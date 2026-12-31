"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";

import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ApiError, setSessionExpiredHandler } from "@/lib/api";
import { uiCopy } from "@/lib/bilingual";
import {
  hasStoredSession,
  login as loginRequest,
  logout as logoutRequest,
  me as meRequest,
  refresh as refreshRequest,
} from "@/lib/auth";
import {
  parseFieldErrors,
  translateValidationMessage,
} from "@/lib/formErrors";
import type { ApiUser } from "@/lib/types";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  user: ApiUser | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  canWrite: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const router = useRouter();

  const clearSession = useCallback(() => {
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const refreshUser = useCallback(async () => {
    const nextUser = await meRequest();
    setUser(nextUser);
    setStatus("authenticated");
  }, []);

  useEffect(() => {
    let cancelled = false;

    setSessionExpiredHandler(() => {
      if (!cancelled) {
        clearSession();
        router.replace("/login");
      }
    });

    async function bootstrap() {
      if (!hasStoredSession()) {
        if (!cancelled) {
          clearSession();
        }
        return;
      }

      const tokens = await refreshRequest();

      if (!tokens) {
        if (!cancelled) {
          clearSession();
        }
        return;
      }

      try {
        const nextUser = await meRequest();

        if (!cancelled) {
          setUser(nextUser);
          setStatus("authenticated");
        }
      } catch {
        if (!cancelled) {
          clearSession();
        }
      }
    }

    void bootstrap();

    return () => {
      cancelled = true;
      setSessionExpiredHandler(null);
    };
  }, [clearSession, router]);

  const login = useCallback(
    async (username: string, password: string) => {
      await loginRequest(username, password);
      await refreshUser();
      router.replace("/");
    },
    [refreshUser, router],
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearSession();
      router.replace("/login");
    }
  }, [clearSession, router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === "authenticated" && user !== null,
      canWrite: user !== null && user.role !== "delivery_staff",
      login,
      logout,
      refreshUser,
    }),
    [user, status, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { status, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const isLoginRoute = pathname === "/login";

  useEffect(() => {
    if (status === "loading") {
      return;
    }

    if (!isAuthenticated && !isLoginRoute) {
      router.replace("/login");
      return;
    }

    if (isAuthenticated && isLoginRoute) {
      router.replace("/");
    }
  }, [status, isAuthenticated, isLoginRoute, router]);

  const blocked =
    status === "loading" ||
    (!isAuthenticated && !isLoginRoute) ||
    (isAuthenticated && isLoginRoute);

  const gateMessage =
    status === "loading"
      ? uiCopy(language, { en: "Loading…", my: "ဖွင့်နေသည်…" })
      : uiCopy(language, { en: "Redirecting…", my: "ပြန်ညွှန်းနေသည်…" });

  // Always keep `{children}` in the tree so Next.js instant-navigation
  // validation (cacheComponents) can see route segments.
  return (
    <>
      {blocked ? (
        <div className="flex min-h-screen items-center justify-center bg-white text-sm text-neutral-500">
          {gateMessage}
        </div>
      ) : null}
      <div
        className={blocked ? "hidden" : undefined}
        style={blocked ? { display: "none" } : undefined}
        aria-hidden={blocked}
      >
        {children}
      </div>
    </>
  );
}

export function getAuthErrorMessage(
  error: unknown,
  language: "en" | "my" = "my",
): string {
  const parsed = parseFieldErrors(error, language);
  if (parsed.form) {
    return parsed.form;
  }
  const firstField = Object.values(parsed.fields)[0];
  if (firstField) {
    return firstField;
  }
  if (error instanceof ApiError) {
    return translateValidationMessage(
      error.message || "Unable to sign in.",
      language,
    );
  }
  if (error instanceof Error) {
    return translateValidationMessage(error.message, language);
  }
  return translateValidationMessage("Unable to sign in.", language);
}

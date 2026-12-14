import { api } from "@/lib/api";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokenPair,
} from "@/lib/tokens";
import type { ApiUser, TokenPair } from "@/lib/types";

let refreshInFlight: Promise<TokenPair | null> | null = null;

export async function login(
  username: string,
  password: string,
): Promise<TokenPair> {
  const { data } = await api<TokenPair>("/auth/login/", {
    method: "POST",
    auth: false,
    skipRefresh: true,
    json: { username, password },
  });

  setTokenPair(data.access, data.refresh);
  return data;
}

export async function refresh(): Promise<TokenPair | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
      return null;
    }

    try {
      const { data } = await api<TokenPair>("/auth/refresh/", {
        method: "POST",
        auth: false,
        skipRefresh: true,
        json: { refresh: refreshToken },
      });

      setTokenPair(data.access, data.refresh ?? refreshToken);
      return {
        access: data.access,
        refresh: data.refresh ?? refreshToken,
      };
    } catch {
      // Avoid wiping a rotated pair if a concurrent refresh already succeeded.
      if (getRefreshToken() === refreshToken) {
        clearTokens();
      }
      return null;
    }
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

export async function logout(): Promise<void> {
  try {
    let refreshToken = getRefreshToken();

    if (!refreshToken) {
      return;
    }

    // Ensure access is usable so the backend can authenticate logout and blacklist refresh.
    if (!getAccessToken()) {
      const tokens = await refresh();
      if (!tokens) {
        return;
      }
      refreshToken = tokens.refresh;
    }

    await api("/auth/logout/", {
      method: "POST",
      json: { refresh: refreshToken },
    });
  } catch {
    // Best-effort blacklist; always clear local tokens.
  } finally {
    clearTokens();
  }
}

export async function me(): Promise<ApiUser> {
  const { data } = await api<ApiUser>("/auth/me/");
  return data;
}

export function hasStoredSession(): boolean {
  return Boolean(getRefreshToken());
}

import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
const pathnameRef = { current: "/" };

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace,
    push: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => pathnameRef.current,
}));

vi.mock("@/lib/auth", () => ({
  hasStoredSession: () => false,
  login: vi.fn(),
  logout: vi.fn(),
  me: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  setSessionExpiredHandler: vi.fn(),
}));

import { AuthGate, AuthProvider } from "@/components/auth/AuthProvider";
import LoginPage from "@/app/login/page";
import { LanguageProvider } from "@/components/i18n/LanguageProvider";

describe("AuthGate", () => {
  beforeEach(() => {
    replace.mockReset();
    pathnameRef.current = "/";
  });

  it("redirects unauthenticated users away from protected routes", async () => {
    pathnameRef.current = "/orders";

    render(
      <LanguageProvider>
        <AuthProvider>
          <AuthGate>
            <div>secret</div>
          </AuthGate>
        </AuthProvider>
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/login");
    });

    expect(
      screen.getByText(/ပြန်ညွှန်းနေသည်… \(Redirecting…\)/),
    ).toBeInTheDocument();
    expect(screen.getByText("secret")).not.toBeVisible();
  });

  it("shows only the login form when on /login without a session", async () => {
    pathnameRef.current = "/login";

    render(
      <LanguageProvider>
        <AuthProvider>
          <AuthGate>
            <LoginPage />
          </AuthGate>
        </AuthProvider>
      </LanguageProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "Hopohdepoh Delivery" }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/အသုံးပြုသူအမည် \(Username\)/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/စကားဝှက် \(Password\)/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /အကောင့်ဝင်ရန် \(Sign in\)/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });
});

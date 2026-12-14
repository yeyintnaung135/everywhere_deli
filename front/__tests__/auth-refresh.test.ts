import { beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.fn();

vi.mock("@/lib/api", () => ({
  api: (...args: unknown[]) => apiMock(...args),
  ApiError: class ApiError extends Error {},
  setSessionExpiredHandler: vi.fn(),
}));

import { refresh } from "@/lib/auth";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setRefreshToken,
} from "@/lib/tokens";

describe("auth.refresh concurrency", () => {
  beforeEach(() => {
    apiMock.mockReset();
    clearTokens();
  });

  it("dedupes concurrent refresh calls into one request and keeps the new pair", async () => {
    setRefreshToken("refresh-old");

    let resolveRequest!: (value: {
      data: { access: string; refresh: string };
    }) => void;

    apiMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const first = refresh();
    const second = refresh();

    expect(apiMock).toHaveBeenCalledTimes(1);
    expect(apiMock).toHaveBeenCalledWith("/auth/refresh/", {
      method: "POST",
      auth: false,
      skipRefresh: true,
      json: { refresh: "refresh-old" },
    });

    resolveRequest({
      data: { access: "access-new", refresh: "refresh-new" },
    });

    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(firstResult).toEqual({
      access: "access-new",
      refresh: "refresh-new",
    });
    expect(secondResult).toEqual({
      access: "access-new",
      refresh: "refresh-new",
    });
    expect(getAccessToken()).toBe("access-new");
    expect(getRefreshToken()).toBe("refresh-new");
  });
});

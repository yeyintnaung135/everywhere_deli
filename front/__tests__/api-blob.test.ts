import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

import {
  ApiError,
  apiBlob,
  downloadBlob,
  parseContentDispositionFilename,
} from "@/lib/api";

describe("parseContentDispositionFilename", () => {
  it("parses quoted filename", () => {
    expect(
      parseContentDispositionFilename(
        'attachment; filename="orders-20261201-20261231.xlsx"',
      ),
    ).toBe("orders-20261201-20261231.xlsx");
  });

  it("parses UTF-8 filename*", () => {
    expect(
      parseContentDispositionFilename(
        "attachment; filename*=UTF-8''orders%20export.xlsx",
      ),
    ).toBe("orders export.xlsx");
  });

  it("returns null when missing", () => {
    expect(parseContentDispositionFilename(null)).toBeNull();
    expect(parseContentDispositionFilename("inline")).toBeNull();
  });
});

describe("apiBlob", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test/api/v1");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns blob and filename on success", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="orders.xlsx"',
        },
      }),
    );

    const result = await apiBlob("/orders/export/", { auth: false });
    expect(result.filename).toBe("orders.xlsx");
    expect(result.blob).toBeInstanceOf(Blob);
    expect(result.blob.size).toBe(3);
  });

  it("throws ApiError with envelope message on failure", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          message: "Authentication required.",
          data: null,
        }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(apiBlob("/orders/export/", { auth: false })).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        message: "Authentication required.",
        status: 401,
      } satisfies Partial<ApiError>),
    );
  });
});

describe("downloadBlob", () => {
  it("creates an object URL and clicks a temporary anchor", () => {
    const click = vi.fn();
    const remove = vi.fn();
    const appendChild = vi
      .spyOn(document.body, "appendChild")
      .mockImplementation((node) => node);
    const createElement = vi.spyOn(document, "createElement").mockReturnValue({
      click,
      remove,
      rel: "",
      href: "",
      download: "",
    } as unknown as HTMLAnchorElement);
    const createObjectURL = vi.fn().mockReturnValue("blob:test");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL,
      revokeObjectURL,
    });

    downloadBlob(new Blob(["data"]), "orders.xlsx");

    expect(createObjectURL).toHaveBeenCalled();
    expect(createElement).toHaveBeenCalledWith("a");
    expect(appendChild).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });
});

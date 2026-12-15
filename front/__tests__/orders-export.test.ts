import { beforeEach, describe, expect, it, vi } from "vitest";

const apiBlob = vi.fn();
const downloadBlob = vi.fn();

vi.mock("@/lib/api", () => ({
  api: vi.fn(),
  apiBlob: (...args: unknown[]) => apiBlob(...args),
  downloadBlob: (...args: unknown[]) => downloadBlob(...args),
}));

describe("exportOrdersExcel", () => {
  beforeEach(() => {
    apiBlob.mockReset();
    downloadBlob.mockReset();
  });

  it("calls /orders/export/ with filters including payment_status", async () => {
    const { exportOrdersExcel } = await import("@/lib/orders");
    apiBlob.mockResolvedValue({
      blob: new Blob(["xlsx"]),
      filename: "orders-20261201-20261231.xlsx",
    });

    await exportOrdersExcel({
      createdFrom: "2026-12-01",
      createdTo: "2026-12-31",
      status: "pending",
      shop: 7,
      paymentType: "cash_paid",
      paymentStatus: "unpaid",
      fulfillmentChannel: "delivery",
    });

    expect(apiBlob).toHaveBeenCalledWith(
      "/orders/export/?status=pending&shop=7&payment_type=cash_paid&payment_status=unpaid&fulfillment_channel=delivery&created_from=2026-12-01&created_to=2026-12-31",
    );
    expect(downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "orders-20261201-20261231.xlsx",
    );
  });

  it("falls back to orders.xlsx when filename is missing", async () => {
    const { exportOrdersExcel } = await import("@/lib/orders");
    apiBlob.mockResolvedValue({
      blob: new Blob(["xlsx"]),
      filename: null,
    });

    await exportOrdersExcel();

    expect(apiBlob).toHaveBeenCalledWith("/orders/export/");
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "orders.xlsx");
  });
});

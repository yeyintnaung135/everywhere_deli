import { describe, expect, it } from "vitest";

import { parseUiStatusFromQuery } from "@/lib/orders";
import { formatReceiverLocation, mapOrder, type ApiOrder } from "@/lib/types";

const sampleOrder: ApiOrder = {
  id: 10,
  order_number: "ED-1001",
  shop: {
    id: 2,
    name: "Ezee Hub",
    phone: "09999999999",
    is_active: true,
  },
  customer: {
    id: 3,
    name: "Aung Aung",
    phone: "09111111111",
    phone2: "09222222222",
    address: "Sanchaung",
    city: "Yangon",
    township: "Sanchaung",
    is_active: true,
  },
  pickup_date: "2026-11-02",
  delivery_date: null,
  status: "pending",
  payment_type: "deli_chgs_only",
  fulfillment_channel: "royal",
  items: [],
  original_amount: "40800.00",
  subtotal: "40800.00",
  discount_amount: "0.00",
  delivery_fee: "4500.00",
  total_amount: "45300.00",
  total_paid: "0.00",
  remaining_balance: "45300.00",
  payment_status: "unpaid",
  note: "Gate note",
  created_at: "2026-12-07T00:00:00Z",
  updated_at: "2026-12-07T00:00:00Z",
};

describe("formatReceiverLocation", () => {
  it("joins address, township, and city without repeating values", () => {
    expect(formatReceiverLocation("Sanchaung", "Sanchaung", "Yangon")).toBe(
      "Sanchaung, Yangon",
    );
    expect(
      formatReceiverLocation("Mayangone, Yangon", "Yangon", "Yangon"),
    ).toBe("Mayangone, Yangon");
    expect(formatReceiverLocation("—", "—", "—")).toBe("—");
  });
});

describe("mapOrder courier fields", () => {
  it("maps shop, receiver phones, amounts, channel, and pay type", () => {
    const row = mapOrder(sampleOrder);

    expect(row.id).toBe("ED-1001");
    expect(row.dbId).toBe(10);
    expect(row.shop).toBe("Ezee Hub");
    expect(row.shopIsActive).toBe(true);
    expect(row.customer).toBe("Aung Aung");
    expect(row.phone).toBe("09111111111");
    expect(row.phone2).toBe("09222222222");
    expect(row.address).toBe("Sanchaung");
    expect(row.city).toBe("Yangon");
    expect(row.township).toBe("Sanchaung");
    expect(row.pickupDate).toContain("2026");
    expect(row.deliveryDate).toBe("—");
    expect(row.originalAmount).toBe(40800);
    expect(row.deliveryFee).toBe(4500);
    expect(row.amount).toBe(45300);
    expect(row.totalPaid).toBe(0);
    expect(row.remainingBalance).toBe(45300);
    expect(row.paymentType).toBe("deli_chgs_only");
    expect(row.channel).toBe("royal");
    expect(row.payment).toBe("Unpaid");
    expect(row.status).toBe("Pending");
    expect(row.apiStatus).toBe("pending");
    expect(row.parcelPhoto).toBeNull();
    expect(row.note).toBe("Gate note");
    expect(row.cashPaidAmount).toBe(0);
    expect(row.royalAmount).toBe(0);
  });

  it("maps confirmed status distinctly from processing", () => {
    const confirmed = mapOrder({ ...sampleOrder, status: "confirmed" });
    const processing = mapOrder({ ...sampleOrder, status: "processing" });

    expect(confirmed.status).toBe("Confirmed");
    expect(confirmed.apiStatus).toBe("confirmed");
    expect(processing.status).toBe("Processing");
    expect(processing.apiStatus).toBe("processing");
  });

  it("falls back when shop or phone2 is missing", () => {
    const row = mapOrder({
      ...sampleOrder,
      shop: null,
      customer: {
        ...sampleOrder.customer,
        phone2: "",
        address: "  ",
        city: "  ",
        township: "",
      },
      pickup_date: null,
      delivery_date: "2026-11-05",
      note: "   ",
    });

    expect(row.shop).toBe("—");
    expect(row.shopIsActive).toBe(true);
    expect(row.phone2).toBe("—");
    expect(row.address).toBe("—");
    expect(row.city).toBe("—");
    expect(row.township).toBe("—");
    expect(row.pickupDate).toBe("—");
    expect(row.deliveryDate).toContain("2026");
    expect(row.note).toBe("");
  });
});

describe("parseUiStatusFromQuery", () => {
  it("accepts allowlisted status labels", () => {
    expect(parseUiStatusFromQuery("Pending")).toBe("Pending");
    expect(parseUiStatusFromQuery("cancelled")).toBe("Cancelled");
    expect(parseUiStatusFromQuery(null)).toBe("All");
  });

  it("rejects SQL injection and other unsafe payloads", () => {
    expect(parseUiStatusFromQuery("' OR 1=1--")).toBe("All");
    expect(parseUiStatusFromQuery("pending; DROP TABLE orders;--")).toBe("All");
    expect(parseUiStatusFromQuery("<script>alert(1)</script>")).toBe("All");
    expect(parseUiStatusFromQuery("not-a-status")).toBe("All");
    expect(parseUiStatusFromQuery("x".repeat(40))).toBe("All");
  });
});

import { describe, expect, it } from "vitest";

import { mapOrder, type ApiOrder } from "@/lib/types";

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
    is_active: true,
  },
  pickup_date: "2026-11-02",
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

describe("mapOrder courier fields", () => {
  it("maps shop, receiver phones, amounts, channel, and pay type", () => {
    const row = mapOrder(sampleOrder);

    expect(row.id).toBe("ED-1001");
    expect(row.dbId).toBe(10);
    expect(row.shop).toBe("Ezee Hub");
    expect(row.customer).toBe("Aung Aung");
    expect(row.phone).toBe("09111111111");
    expect(row.phone2).toBe("09222222222");
    expect(row.address).toBe("Sanchaung");
    expect(row.pickupDate).toContain("2026");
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
      },
      pickup_date: null,
      note: "   ",
    });

    expect(row.shop).toBe("—");
    expect(row.phone2).toBe("—");
    expect(row.address).toBe("—");
    expect(row.pickupDate).toBe("—");
    expect(row.note).toBe("");
  });
});

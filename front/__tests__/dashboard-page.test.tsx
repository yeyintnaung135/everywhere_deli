import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DashboardPage from "@/app/page";
import { mapOrder, type ApiOrder } from "@/lib/types";
import { renderWithLanguage } from "./test-utils";

const recentOrder: ApiOrder = {
  id: 1,
  order_number: "ORD-1024",
  shop: {
    id: 1,
    name: "Ezee Hub",
    phone: "09999999999",
    is_active: true,
  },
  customer: {
    id: 1,
    name: "Aung Aung",
    phone: "09 123456789",
    is_active: true,
  },
  pickup_date: "2026-11-02",
  delivery_date: "2026-11-03",
  status: "completed",
  payment_type: "cash_paid",
  fulfillment_channel: "delivery",
  items: [],
  original_amount: "125000.00",
  subtotal: "125000.00",
  discount_amount: "0.00",
  delivery_fee: "0.00",
  total_amount: "125000.00",
  total_paid: "125000.00",
  remaining_balance: "0.00",
  payment_status: "paid",
  note: "",
  created_at: "2026-12-07T00:00:00Z",
  updated_at: "2026-12-07T00:00:00Z",
};

const listOrders = vi.fn();
const countOrders = vi.fn();
const getOrderStats = vi.fn();
const countDeliveries = vi.fn();

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: () => ({
    user: {
      id: 1,
      username: "admin",
      email: "",
      first_name: "Admin",
      last_name: "User",
      is_staff: true,
      is_superuser: true,
      role: "admin",
    },
    status: "authenticated",
    isAuthenticated: true,
    canWrite: true,
    login: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock("@/lib/orders", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/orders")>("@/lib/orders");

  return {
    ...actual,
    listOrders: (...args: unknown[]) => listOrders(...args),
    countOrders: (...args: unknown[]) => countOrders(...args),
    getOrderStats: (...args: unknown[]) => getOrderStats(...args),
  };
});

vi.mock("@/lib/deliveries", () => ({
  countDeliveries: (...args: unknown[]) => countDeliveries(...args),
}));

describe("DashboardPage", () => {
  beforeEach(() => {
    listOrders.mockReset();
    countOrders.mockReset();
    getOrderStats.mockReset();
    countDeliveries.mockReset();

    countOrders.mockImplementation(async (params: { status?: string } = {}) => {
      if (params.status === "pending") {
        return 48;
      }
      if (params.status === "shipping") {
        return 18;
      }
      if (params.status === "completed") {
        return 36;
      }
      return 1284;
    });

    countDeliveries.mockResolvedValue(18);
    getOrderStats.mockResolvedValue({
      total_revenue: "4500.00",
      outstanding_debt: "12500.00",
      total_collect_amount: "20000.00",
      total_royal_charges: "6300.00",
    });

    listOrders.mockResolvedValue({
      orders: [mapOrder(recentOrder)],
      meta: { count: 1, page: 1, page_size: 5 },
    });
  });

  it("renders the overview heading and summary stats", async () => {
    renderWithLanguage(<DashboardPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /ခြုံငုံသုံးသပ်ချက်/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/အော်ဒါစုစုပေါင်း/)).toBeInTheDocument();
    expect(await screen.findByText("1,284")).toBeInTheDocument();
    expect(screen.getByText(/စုစုပေါင်းဝင်ငွေ/)).toBeInTheDocument();
    expect(await screen.findByText("4,500")).toBeInTheDocument();
    expect(screen.getByText(/ကျန်ရှိသောအကြွေး/)).toBeInTheDocument();
    expect(await screen.findByText("12,500")).toBeInTheDocument();
    expect(screen.getByText(/Royal Chgs စုစုပေါင်း/)).toBeInTheDocument();
    expect(await screen.findByText("6,300")).toBeInTheDocument();
    expect(screen.getByText(/နောက်ဆုံးအော်ဒါများ/)).toBeInTheDocument();
    expect(await screen.findByText("ORD-1024")).toBeInTheDocument();
    expect(screen.getByText(/မင်္ဂလာပါ၊ .*Admin User/)).toBeInTheDocument();
  });

  it("links recent orders to the orders page", async () => {
    renderWithLanguage(<DashboardPage />);

    await waitFor(() => {
      expect(listOrders).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          pageSize: 5,
          excludeStatus: "cancelled",
          createdFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          createdTo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
    });
    expect(getOrderStats).toHaveBeenCalledWith(
      expect.objectContaining({
        createdFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        createdTo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );

    expect(
      screen.getByRole("link", { name: /အားလုံးကြည့်ရန်/ }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/orders\?/));
  });

  it("links overview stats cards to the orders list", async () => {
    renderWithLanguage(<DashboardPage />);

    await screen.findByText("1,284");

    expect(
      screen.getByRole("link", { name: /အော်ဒါစုစုပေါင်း/i }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/orders\?/));
    expect(
      screen.getByRole("link", { name: /စောင့်ဆိုင်းနေသောအော်ဒါ/i }),
    ).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/orders\?.*status=Pending/),
    );
    expect(
      screen.getByRole("link", { name: /စုစုပေါင်းဝင်ငွေ/i }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/orders\?/));
    expect(
      screen.getByRole("link", { name: /ကျန်ရှိသောအကြွေး/i }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/orders\?/));
    expect(
      screen.getByRole("link", { name: /Royal Chgs စုစုပေါင်း/i }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/orders\?/));
  });
});

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import OrdersPage from "@/app/orders/page";
import type { ApiOrder } from "@/lib/types";
import { mapOrder } from "@/lib/types";
import { renderWithLanguage } from "./test-utils";

const apiOrders: ApiOrder[] = [
  {
    id: 1,
    order_number: "ORD-1024",
    customer: {
      id: 1,
      name: "Aung Aung",
      phone: "09 123456789",
      is_active: true,
    },
    status: "completed",
    items: [],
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
  },
  {
    id: 2,
    order_number: "ORD-1025",
    customer: {
      id: 2,
      name: "Su Su",
      phone: "09 987654321",
      is_active: true,
    },
    status: "processing",
    items: [],
    subtotal: "85000.00",
    discount_amount: "0.00",
    delivery_fee: "0.00",
    total_amount: "85000.00",
    total_paid: "0.00",
    remaining_balance: "85000.00",
    payment_status: "unpaid",
    note: "",
    created_at: "2026-12-07T00:00:00Z",
    updated_at: "2026-12-07T00:00:00Z",
  },
  {
    id: 3,
    order_number: "ORD-1026",
    customer: {
      id: 3,
      name: "Mg Mg",
      phone: "09 456789123",
      is_active: true,
    },
    status: "shipping",
    items: [],
    subtotal: "240000.00",
    discount_amount: "0.00",
    delivery_fee: "0.00",
    total_amount: "240000.00",
    total_paid: "240000.00",
    remaining_balance: "0.00",
    payment_status: "paid",
    note: "",
    created_at: "2026-12-06T00:00:00Z",
    updated_at: "2026-12-06T00:00:00Z",
  },
  {
    id: 4,
    order_number: "ORD-1027",
    customer: {
      id: 4,
      name: "Hla Hla",
      phone: "09 789123456",
      is_active: true,
    },
    status: "pending",
    items: [],
    subtotal: "65000.00",
    discount_amount: "0.00",
    delivery_fee: "0.00",
    total_amount: "65000.00",
    total_paid: "20000.00",
    remaining_balance: "45000.00",
    payment_status: "partial",
    note: "",
    created_at: "2026-12-06T00:00:00Z",
    updated_at: "2026-12-06T00:00:00Z",
  },
  {
    id: 5,
    order_number: "ORD-1028",
    customer: {
      id: 5,
      name: "Kyaw Kyaw",
      phone: "09 321654987",
      is_active: true,
    },
    status: "completed",
    items: [],
    subtotal: "150000.00",
    discount_amount: "0.00",
    delivery_fee: "0.00",
    total_amount: "150000.00",
    total_paid: "150000.00",
    remaining_balance: "0.00",
    payment_status: "paid",
    note: "",
    created_at: "2026-12-05T00:00:00Z",
    updated_at: "2026-12-05T00:00:00Z",
  },
  {
    id: 6,
    order_number: "ORD-1029",
    customer: {
      id: 6,
      name: "Mya Mya",
      phone: "09 222333444",
      is_active: true,
    },
    status: "pending",
    items: [],
    subtotal: "95000.00",
    discount_amount: "0.00",
    delivery_fee: "0.00",
    total_amount: "95000.00",
    total_paid: "0.00",
    remaining_balance: "95000.00",
    payment_status: "unpaid",
    note: "",
    created_at: "2026-12-05T00:00:00Z",
    updated_at: "2026-12-05T00:00:00Z",
  },
];

const listOrders = vi.fn();
const createOrder = vi.fn();
const countOrders = vi.fn();
const listCustomers = vi.fn();
const listProducts = vi.fn();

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
  const actual = await vi.importActual<typeof import("@/lib/orders")>(
    "@/lib/orders",
  );

  return {
    ...actual,
    listOrders: (...args: unknown[]) => listOrders(...args),
    createOrder: (...args: unknown[]) => createOrder(...args),
    countOrders: (...args: unknown[]) => countOrders(...args),
  };
});

vi.mock("@/lib/customers", () => ({
  listCustomers: (...args: unknown[]) => listCustomers(...args),
}));

vi.mock("@/lib/products", () => ({
  listProducts: (...args: unknown[]) => listProducts(...args),
}));

function filterOrders(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string | null;
}) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 5;
  const search = params.search?.trim().toLowerCase() ?? "";

  let rows = apiOrders;

  if (params.status) {
    rows = rows.filter((order) => order.status === params.status);
  }

  if (search) {
    rows = rows.filter(
      (order) =>
        order.order_number.toLowerCase().includes(search) ||
        order.customer.name.toLowerCase().includes(search) ||
        order.customer.phone.includes(search),
    );
  }

  const start = (page - 1) * pageSize;

  return {
    orders: rows.slice(start, start + pageSize).map(mapOrder),
    meta: {
      count: rows.length,
      page,
      page_size: pageSize,
    },
  };
}

describe("OrdersPage", () => {
  beforeEach(() => {
    listOrders.mockReset();
    createOrder.mockReset();
    countOrders.mockReset();
    listCustomers.mockReset();
    listProducts.mockReset();

    listOrders.mockImplementation(async (params = {}) => filterOrders(params));

    countOrders.mockImplementation(async (params = {}) => {
      const { meta } = filterOrders({ ...params, page: 1, pageSize: 1 });
      return meta.count;
    });

    listCustomers.mockResolvedValue({
      customers: [
        {
          id: "1",
          name: "Aung Aung",
          phone: "09 123456789",
          email: "—",
          address: "—",
          totalOrders: null,
          totalSpent: null,
          status: "Active",
          joinedDate: "Dec 01, 2026",
        },
      ],
      meta: { count: 1, page: 1, page_size: 100 },
    });

    listProducts.mockResolvedValue({
      products: [
        {
          id: 10,
          name: "Sandwich",
          sku: "SAND-01",
          description: "",
          price: "3500.00",
          is_active: true,
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
      ],
      meta: { count: 1, page: 1, page_size: 100 },
    });
  });

  it("renders the default Myanmar orders heading and first page of orders", async () => {
    renderWithLanguage(<OrdersPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "အော်ဒါများ" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("ORD-1024")).toBeInTheDocument();
    expect(screen.getByText("Aung Aung")).toBeInTheDocument();
    expect(screen.queryByText("ORD-1029")).not.toBeInTheDocument();
  });

  it("filters orders by search text", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.type(
      screen.getByPlaceholderText("အော်ဒါရှာရန်..."),
      "Su Su",
    );

    await waitFor(() => {
      expect(listOrders).toHaveBeenCalledWith(
        expect.objectContaining({ search: "Su Su" }),
      );
    });

    expect(await screen.findByText("ORD-1025")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("ORD-1024")).not.toBeInTheDocument();
    });
  });

  it("shows an empty state when no orders match", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.type(
      screen.getByPlaceholderText("အော်ဒါရှာရန်..."),
      "missing-order",
    );

    expect(await screen.findByText("အော်ဒါမတွေ့ပါ")).toBeInTheDocument();
  });

  it("opens and closes the order details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: "View ORD-1024" }));

    expect(
      screen.getByRole("heading", { name: "အော်ဒါအချက်အလက်" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("09 123456789").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(
      screen.queryByRole("heading", { name: "အော်ဒါအချက်အလက်" }),
    ).not.toBeInTheDocument();
  });

  it("moves to the next page of orders", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: /ရှေ့သို့/ }));

    expect(await screen.findByText("ORD-1029")).toBeInTheDocument();
    expect(screen.queryByText("ORD-1024")).not.toBeInTheDocument();
  });
});

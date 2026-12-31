import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import OrdersPage from "@/app/orders/page";
import type { ApiOrder } from "@/lib/types";
import { mapOrder } from "@/lib/types";
import { renderWithLanguage } from "./test-utils";

function makeOrder(
  overrides: Partial<ApiOrder> &
    Pick<ApiOrder, "id" | "order_number" | "status" | "total_amount"> & {
      customer: ApiOrder["customer"];
    },
): ApiOrder {
  return {
    shop: {
      id: 1,
      name: "Ezee Hub",
      phone: "09999999999",
      is_active: true,
    },
    pickup_date: "2026-11-02",
    delivery_date: "2026-11-03",
    payment_type: "cash_paid",
    fulfillment_channel: "delivery",
    items: [],
    original_amount: overrides.total_amount,
    subtotal: overrides.total_amount,
    discount_amount: "0.00",
    delivery_fee: "4500.00",
    total_paid: "0.00",
    remaining_balance: overrides.total_amount,
    payment_status: "unpaid",
    note: "",
    created_at: "2026-12-07T00:00:00Z",
    updated_at: "2026-12-07T00:00:00Z",
    ...overrides,
  };
}

const apiOrders: ApiOrder[] = [
  makeOrder({
    id: 1,
    order_number: "ORD-1024",
    customer: {
      id: 1,
      name: "Aung Aung",
      phone: "09 123456789",
      phone2: "09 111",
      address: "Sanchaung",
      city: "Yangon",
      township: "Sanchaung",
      is_active: true,
    },
    status: "completed",
    total_amount: "125000.00",
    total_paid: "125000.00",
    remaining_balance: "0.00",
    payment_status: "paid",
  }),
  makeOrder({
    id: 2,
    order_number: "ORD-1025",
    customer: {
      id: 2,
      name: "Su Su",
      phone: "09 987654321",
      is_active: true,
    },
    status: "processing",
    total_amount: "85000.00",
    fulfillment_channel: "royal",
    payment_type: "deli_chgs_only",
  }),
  makeOrder({
    id: 3,
    order_number: "ORD-1026",
    customer: {
      id: 3,
      name: "Mg Mg",
      phone: "09 456789123",
      is_active: true,
    },
    status: "shipping",
    total_amount: "240000.00",
    total_paid: "240000.00",
    remaining_balance: "0.00",
    payment_status: "paid",
  }),
  makeOrder({
    id: 4,
    order_number: "ORD-1027",
    customer: {
      id: 4,
      name: "Hla Hla",
      phone: "09 789123456",
      is_active: true,
    },
    status: "pending",
    total_amount: "65000.00",
    total_paid: "20000.00",
    remaining_balance: "45000.00",
    payment_status: "partial",
  }),
  makeOrder({
    id: 5,
    order_number: "ORD-1028",
    customer: {
      id: 5,
      name: "Kyaw Kyaw",
      phone: "09 321654987",
      is_active: true,
    },
    status: "completed",
    total_amount: "150000.00",
    total_paid: "150000.00",
    remaining_balance: "0.00",
    payment_status: "paid",
  }),
  makeOrder({
    id: 6,
    order_number: "ORD-1029",
    customer: {
      id: 6,
      name: "Mya Mya",
      phone: "09 222333444",
      is_active: true,
    },
    status: "pending",
    total_amount: "95000.00",
  }),
];

const listOrders = vi.fn();
const createOrder = vi.fn();
const countOrders = vi.fn();
const getOrderStats = vi.fn();
const getOrderDetail = vi.fn();
const updateOrder = vi.fn();
const updateOrderStatus = vi.fn();
const cancelOrder = vi.fn();
const uploadOrderParcelPhoto = vi.fn();
const deleteOrderParcelPhoto = vi.fn();
const exportOrdersExcel = vi.fn();
const listShops = vi.fn();
const listOrderPayments = vi.fn();
const createOrderPayment = vi.fn();

const authState = {
  canWrite: true,
  role: "admin" as "admin" | "manager" | "staff" | "delivery_staff",
};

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
      role: authState.role,
    },
    status: "authenticated",
    isAuthenticated: true,
    canWrite: authState.canWrite,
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
    getOrderStats: (...args: unknown[]) => getOrderStats(...args),
    getOrderDetail: (...args: unknown[]) => getOrderDetail(...args),
    updateOrder: (...args: unknown[]) => updateOrder(...args),
    updateOrderStatus: (...args: unknown[]) => updateOrderStatus(...args),
    cancelOrder: (...args: unknown[]) => cancelOrder(...args),
    uploadOrderParcelPhoto: (...args: unknown[]) =>
      uploadOrderParcelPhoto(...args),
    deleteOrderParcelPhoto: (...args: unknown[]) =>
      deleteOrderParcelPhoto(...args),
    exportOrdersExcel: (...args: unknown[]) => exportOrdersExcel(...args),
  };
});

vi.mock("@/lib/payments", () => ({
  listOrderPayments: (...args: unknown[]) => listOrderPayments(...args),
  createOrderPayment: (...args: unknown[]) => createOrderPayment(...args),
}));

vi.mock("@/lib/shops", () => ({
  listShops: (...args: unknown[]) => listShops(...args),
}));

function findApiOrder(id: number): ApiOrder {
  const order = apiOrders.find((item) => item.id === id);
  if (!order) {
    throw new Error(`Missing order ${id}`);
  }
  return order;
}

function filterOrders(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string | null;
  excludeStatus?: string | null;
  fulfillmentChannel?: string | null;
  paymentType?: string | null;
}) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 5;
  const search = params.search?.trim().toLowerCase() ?? "";

  let rows = apiOrders;

  if (params.status) {
    rows = rows.filter((order) => order.status === params.status);
  } else if (params.excludeStatus) {
    rows = rows.filter((order) => order.status !== params.excludeStatus);
  }

  if (params.fulfillmentChannel) {
    rows = rows.filter(
      (order) => order.fulfillment_channel === params.fulfillmentChannel,
    );
  }

  if (params.paymentType) {
    rows = rows.filter((order) => order.payment_type === params.paymentType);
  }

  if (search) {
    rows = rows.filter(
      (order) =>
        order.order_number.toLowerCase().includes(search) ||
        order.customer.name.toLowerCase().includes(search) ||
        order.customer.phone.includes(search) ||
        (order.shop?.name.toLowerCase().includes(search) ?? false),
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
    authState.canWrite = true;
    authState.role = "admin";

    listOrders.mockReset();
    createOrder.mockReset();
    countOrders.mockReset();
    getOrderStats.mockReset();
    getOrderDetail.mockReset();
    updateOrder.mockReset();
    updateOrderStatus.mockReset();
    cancelOrder.mockReset();
    uploadOrderParcelPhoto.mockReset();
    deleteOrderParcelPhoto.mockReset();
    exportOrdersExcel.mockReset();
    listShops.mockReset();
    listOrderPayments.mockReset();
    createOrderPayment.mockReset();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    exportOrdersExcel.mockResolvedValue(undefined);

    listOrders.mockImplementation(async (params = {}) => filterOrders(params));

    countOrders.mockImplementation(async (params = {}) => {
      const { meta } = filterOrders({ ...params, page: 1, pageSize: 1 });
      return meta.count;
    });

    getOrderStats.mockResolvedValue({
      total_revenue: "0.00",
      outstanding_debt: "0.00",
      total_collect_amount: "125000.00",
      total_royal_charges: "0.00",
    });

    getOrderDetail.mockImplementation(async (id: number) => findApiOrder(id));

    listOrderPayments.mockResolvedValue({
      payments: [],
      meta: { count: 0, page: 1, page_size: 50 },
    });

    listShops.mockResolvedValue({
      shops: [
        {
          id: 1,
          name: "Ezee Hub",
          phone: "09999999999",
          address: "",
          note: "",
          is_active: true,
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
      ],
      meta: { count: 1, page: 1, page_size: 100 },
    });

    createOrder.mockImplementation(async (input) =>
      mapOrder(
        makeOrder({
          id: 2000,
          order_number: "ORD-2000",
          customer: {
            id: input.customer ?? 99,
            name: input.receiver_name ?? "Aung Aung",
            phone: input.receiver_phone ?? "09 123456789",
            is_active: true,
          },
          shop: {
            id: input.shop,
            name: "Ezee Hub",
            phone: "09999999999",
            is_active: true,
          },
          status: "pending",
          original_amount: input.original_amount ?? "0",
          delivery_fee: input.delivery_fee ?? "0",
          total_amount: String(
            Number(input.original_amount ?? 0) + Number(input.delivery_fee ?? 0),
          ),
          payment_type: input.payment_type ?? "cash_paid",
          fulfillment_channel: input.fulfillment_channel ?? "delivery",
          pickup_date: input.pickup_date ?? null,
        }),
      ),
    );

    updateOrderStatus.mockImplementation(async (id: number, status: string) => {
      const current = findApiOrder(id);
      const updated = { ...current, status: status as ApiOrder["status"] };
      getOrderDetail.mockImplementation(async (orderId: number) =>
        orderId === id ? updated : findApiOrder(orderId),
      );
      return mapOrder(updated);
    });

    uploadOrderParcelPhoto.mockImplementation(async (id: number) => {
      const current = findApiOrder(id);
      const updated = {
        ...current,
        parcel_photo: "http://localhost/media/orders/parcels/test.jpg",
      };
      getOrderDetail.mockImplementation(async (orderId: number) =>
        orderId === id ? updated : findApiOrder(orderId),
      );
      return mapOrder(updated);
    });

    deleteOrderParcelPhoto.mockImplementation(async (id: number) => {
      const current = findApiOrder(id);
      const updated = { ...current, parcel_photo: null };
      getOrderDetail.mockImplementation(async (orderId: number) =>
        orderId === id ? updated : findApiOrder(orderId),
      );
      return mapOrder(updated);
    });

    cancelOrder.mockImplementation(async (id: number) => {
      const current = findApiOrder(id);
      return mapOrder({ ...current, status: "cancelled" });
    });
  });

  it("renders the default Myanmar orders heading and first page of orders", async () => {
    renderWithLanguage(<OrdersPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /အော်ဒါများ/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText("ORD-1024")).toBeInTheDocument();
    expect(screen.getByText("Aung Aung")).toBeInTheDocument();
    expect(screen.getByText("09 123456789")).toBeInTheDocument();
    expect(screen.getByText("09 111")).toBeInTheDocument();
    expect(
      screen.getAllByText(/Sanchaung/).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Ezee Hub").length).toBeGreaterThan(0);
    expect(screen.queryByText("ORD-1029")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(listOrders).toHaveBeenCalledWith(
        expect.objectContaining({
          status: null,
          excludeStatus: "cancelled",
          createdFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          createdTo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
      expect(getOrderStats).toHaveBeenCalledWith(
        expect.objectContaining({
          createdFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          createdTo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
    });
  });

  it("filters orders by channel", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.selectOptions(screen.getByLabelText(/လမ်းကြောင်း/), "royal");

    await waitFor(() => {
      expect(listOrders).toHaveBeenCalledWith(
        expect.objectContaining({ fulfillmentChannel: "royal" }),
      );
    });

    expect(await screen.findByText("ORD-1025")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("ORD-1024")).not.toBeInTheDocument();
    });
  });

  it("filters orders by payment type", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.selectOptions(
      screen.getByLabelText(/ငွေပေးအမျိုးအစား/),
      "deli_chgs_only",
    );

    await waitFor(() => {
      expect(listOrders).toHaveBeenCalledWith(
        expect.objectContaining({ paymentType: "deli_chgs_only" }),
      );
    });

    expect(await screen.findByText("ORD-1025")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("ORD-1024")).not.toBeInTheDocument();
    });
  });

  it("filters orders by search text", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.type(
      screen.getByPlaceholderText(/ဆိုင်၊ လက်ခံသူ၊ အော်ဒါရှာရန်\.\.\./),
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
      screen.getByPlaceholderText(/ဆိုင်၊ လက်ခံသူ၊ အော်ဒါရှာရန်\.\.\./),
      "missing-order",
    );

    expect(
      await screen.findByText(/ပို့ဆောင်မှုအော်ဒါမတွေ့ပါ/),
    ).toBeInTheDocument();
  });

  it("opens order details from the order ID", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: "ORD-1024" }));

    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("09 123456789")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(
      screen.queryByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).not.toBeInTheDocument();
  });

  it("opens and closes the order details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: "View ORD-1024" }));

    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("09 123456789")).toBeInTheDocument();
    expect(screen.getByDisplayValue("09 111")).toBeInTheDocument();
    expect(screen.getAllByDisplayValue(/Sanchaung/).length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue(/Yangon/)).toBeInTheDocument();
    expect(screen.getByDisplayValue("Aung Aung")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(
      screen.queryByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).not.toBeInTheDocument();
  });

  it("records a receiver payment from job details", async () => {
    const user = userEvent.setup();

    createOrderPayment.mockResolvedValue({
      id: 99,
      order: 4,
      order_number: "ORD-1027",
      amount: "20000.00",
      method: "cash",
      status: "completed",
      reference_number: "R-99",
      note: "",
      paid_at: "2026-12-08T00:00:00Z",
      created_at: "2026-12-08T00:00:00Z",
    });

    getOrderDetail.mockImplementation(async (id: number) => {
      const order = findApiOrder(id);
      if (id === 4 && createOrderPayment.mock.calls.length > 0) {
        return {
          ...order,
          total_paid: "40000.00",
          remaining_balance: "25000.00",
          payment_status: "partial" as const,
        };
      }
      return order;
    });

    listOrderPayments.mockImplementation(async () => {
      if (createOrderPayment.mock.calls.length > 0) {
        return {
          payments: [
            {
              id: 99,
              order: 4,
              order_number: "ORD-1027",
              amount: "20000.00",
              method: "cash" as const,
              status: "completed" as const,
              reference_number: "R-99",
              note: "",
              paid_at: "2026-12-08T00:00:00Z",
              created_at: "2026-12-08T00:00:00Z",
            },
          ],
          meta: { count: 1, page: 1, page_size: 50 },
        };
      }

      return {
        payments: [],
        meta: { count: 0, page: 1, page_size: 50 },
      };
    });

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1027");

    await user.click(screen.getByRole("button", { name: "View ORD-1027" }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /ငွေကောက်ခံမှတ်ရန်/ }),
    );
    await user.click(screen.getByRole("button", { name: /ငွေသိမ်းရန်/ }));

    await waitFor(() => {
      expect(createOrderPayment).toHaveBeenCalledWith(
        4,
        expect.objectContaining({
          amount: "45000",
          method: "cash",
        }),
      );
    });
  });

  it("saves cash paid settlement from job details", async () => {
    const user = userEvent.setup();

    updateOrder.mockImplementation(async (id: number, input) =>
      mapOrder({
        ...findApiOrder(id),
        cash_paid_at: input.cash_paid_at ?? null,
        cash_paid_amount: input.cash_paid_amount ?? "0",
      }),
    );

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: "View ORD-1024" }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();

    const dialog = screen.getByRole("heading", {
      name: /အော်ဒါအချက်အလက်/,
    }).parentElement?.parentElement as HTMLElement;

    const settlementSave = within(dialog).getByRole("button", {
      name: /အခြေချမှုသိမ်းရန်/,
    });
    const settlementForm = settlementSave.closest("form") as HTMLElement;

    const settlementDates = Array.from(
      settlementForm.querySelectorAll('input[type="date"]'),
    );
    expect(settlementDates.length).toBeGreaterThan(0);
    await user.type(settlementDates[0] as HTMLElement, "2026-12-08");

    const amountInputs = within(settlementForm).getAllByPlaceholderText("0");
    await user.clear(amountInputs[0]);
    await user.type(amountInputs[0], "40800");

    await user.click(settlementSave);

    await waitFor(() => {
      expect(updateOrder).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          cash_paid_at: "2026-12-08",
          cash_paid_amount: "40800",
        }),
      );
    });
  });

  it("creates a courier job via typed receiver inputs", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: /အော်ဒါအသစ်/ }));

    const dialog = screen.getByRole("heading", {
      name: /ပို့ဆောင်မှုအော်ဒါအသစ်/,
    }).parentElement?.parentElement as HTMLElement;

    await user.selectOptions(
      within(dialog).getAllByRole("combobox")[0],
      "1",
    );
    await user.type(
      within(dialog).getByPlaceholderText(/လက်ခံသူအမည် ရိုက်ထည့်ရန်/),
      "မောင်မောင်",
    );
    await user.type(
      within(dialog).getByPlaceholderText("09xxxxxxxxx"),
      "09998887766",
    );
    expect(within(dialog).getAllByDisplayValue(/Yangon/)).toHaveLength(2);

    await user.type(
      within(dialog).getByPlaceholderText(/မဖြစ်မနေမဟုတ် \(Optional\)/),
      "09991112233",
    );
    await user.type(
      within(dialog).getByPlaceholderText(/လိပ်စာ \(မဖြစ်မနေမဟုတ်\)/),
      "စမ်းချောင်း",
    );

    const townshipSelect = within(dialog)
      .getAllByRole("combobox")
      .filter((el) => !(el instanceof HTMLSelectElement))[1];
    await user.click(townshipSelect);
    await user.clear(townshipSelect);
    await user.type(townshipSelect, "San");
    await user.click(within(dialog).getByRole("option", { name: /Sanchaung/ }));

    const amountInputs = within(dialog).getAllByPlaceholderText("0");
    await user.type(amountInputs[0], "40800");
    await user.type(amountInputs[1], "4500");

    await user.click(
      within(dialog).getByRole("button", { name: /အော်ဒါဖန်တီးရန်/ }),
    );

    await waitFor(() => {
      expect(createOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          shop: 1,
          receiver_name: "မောင်မောင်",
          receiver_phone: "09998887766",
          receiver_phone2: "09991112233",
          receiver_address: "စမ်းချောင်း",
          receiver_city: "Yangon",
          receiver_township: "Sanchaung",
          original_amount: "40800",
          delivery_fee: "4500",
          payment_type: "cash_paid",
          fulfillment_channel: "delivery",
        }),
      );
      expect(createOrder).toHaveBeenCalledWith(
        expect.not.objectContaining({
          customer: expect.anything(),
        }),
      );
    });
  });

  it("shows Royal Chgs when create channel is royal and keeps collect amount unchanged", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: /အော်ဒါအသစ်/ }));

    const dialog = screen.getByRole("heading", {
      name: /ပို့ဆောင်မှုအော်ဒါအသစ်/,
    }).parentElement?.parentElement as HTMLElement;

    expect(within(dialog).queryByText("Royal Chgs")).not.toBeInTheDocument();

    await user.selectOptions(
      within(dialog).getAllByRole("combobox")[0],
      "1",
    );
    await user.type(
      within(dialog).getByPlaceholderText(/လက်ခံသူအမည် ရိုက်ထည့်ရန်/),
      "မောင်မောင်",
    );
    await user.type(
      within(dialog).getByPlaceholderText("09xxxxxxxxx"),
      "09998887766",
    );

    const channelSelect = within(dialog)
      .getAllByRole("combobox")
      .find(
        (el): el is HTMLSelectElement =>
          el instanceof HTMLSelectElement &&
          Array.from(el.options).some((option) => option.value === "royal"),
      ) as HTMLSelectElement;
    await user.selectOptions(channelSelect, "royal");

    expect(within(dialog).getByText("Royal Chgs")).toBeInTheDocument();

    const amountInputs = within(dialog).getAllByPlaceholderText("0");
    await user.type(amountInputs[0], "40800");
    await user.type(amountInputs[1], "4500");
    await user.type(amountInputs[2], "3500");

    expect(within(dialog).getByText(/45,300/)).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: /အော်ဒါဖန်တီးရန်/ }),
    );

    await waitFor(() => {
      expect(createOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          original_amount: "40800",
          delivery_fee: "4500",
          royal_amount: "3500",
          fulfillment_channel: "royal",
        }),
      );
    });
  });

  it("saves Royal Chgs from order edit when channel is royal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1027");

    await user.click(screen.getByRole("button", { name: "View ORD-1027" }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();

    const dialog = screen.getByRole("heading", {
      name: /အော်ဒါအချက်အလက်/,
    }).parentElement?.parentElement as HTMLElement;

    const channelSelect = within(dialog)
      .getAllByRole("combobox")
      .find(
        (el): el is HTMLSelectElement =>
          el instanceof HTMLSelectElement &&
          Array.from(el.options).some((option) => option.value === "royal"),
      ) as HTMLSelectElement;
    await user.selectOptions(channelSelect, "royal");

    const royalInput = within(dialog).getByLabelText("Royal Chgs");
    await user.clear(royalInput);
    await user.type(royalInput, "2800");

    await user.click(within(dialog).getByRole("button", { name: /အော်ဒါသိမ်းရန်/ }));

    await waitFor(() => {
      expect(updateOrder).toHaveBeenCalledWith(
        4,
        expect.objectContaining({
          fulfillment_channel: "royal",
          royal_amount: "2800",
        }),
      );
    });
  });

  it("moves to the next page of orders", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: /ရှေ့သို့/ }));

    expect(await screen.findByText("ORD-1029")).toBeInTheDocument();
    expect(screen.queryByText("ORD-1024")).not.toBeInTheDocument();
  });

  it("updates full job details including status from detail form", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1027");

    await user.click(screen.getByRole("button", { name: "View ORD-1027" }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();

    const statusSelect = screen.getByLabelText(/အခြေအနေပြောင်းရန်/);
    await user.selectOptions(statusSelect, "cancelled");

    const nameInput = screen.getByDisplayValue("Hla Hla");
    await user.clear(nameInput);
    await user.type(nameInput, "Updated Name");

    await user.click(screen.getByRole("button", { name: /အော်ဒါသိမ်းရန်/ }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါပယ်ဖျက်မလား။/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ပယ်ဖျက်မည်/ }));

    await waitFor(() => {
      expect(updateOrder).toHaveBeenCalledWith(
        4,
        expect.objectContaining({
          receiver_name: "Updated Name",
          receiver_phone: "09 789123456",
          shop: 1,
        }),
      );
      expect(updateOrderStatus).toHaveBeenCalledWith(4, "cancelled");
    });
  });

  it("shows Myanmar field errors under create inputs when required fields are empty", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: /အော်ဒါအသစ်/ }));
    expect(
      await screen.findByRole("heading", {
        name: /ပို့ဆောင်မှုအော်ဒါအသစ်/,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /အော်ဒါဖန်တီးရန်/ }));

    expect(await screen.findByText(/ဆိုင်လိုအပ်သည်။/)).toBeInTheDocument();
    expect(screen.getByText(/လက်ခံသူအမည်လိုအပ်သည်။/)).toBeInTheDocument();
    expect(screen.getByText(/လက်ခံသူဖုန်းလိုအပ်သည်။/)).toBeInTheDocument();
    expect(createOrder).not.toHaveBeenCalled();
  });

  it("soft-cancels a job from the details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1027");

    await user.click(screen.getByRole("button", { name: "View ORD-1027" }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ဖျက်ရန်/ }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါပယ်ဖျက်မလား။/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ပယ်ဖျက်မည်/ }));

    await waitFor(() => {
      expect(cancelOrder).toHaveBeenCalledWith(4);
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
      ).not.toBeInTheDocument();
    });
  });

  it("hides delete for completed orders", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: "View ORD-1024" }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: /ဖျက်ရန်/ }),
    ).not.toBeInTheDocument();
  });

  it("hides order edit form for non-admin roles", async () => {
    const user = userEvent.setup();
    authState.canWrite = true;
    authState.role = "staff";

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1027");

    await user.click(screen.getByRole("button", { name: "View ORD-1027" }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(/အခြေအနေပြောင်းရန်/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /အော်ဒါသိမ်းရန်/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Su Su")).toBeInTheDocument();
  });

  it("uploads parcel photo after create and rejects non-photo files", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: /အော်ဒါအသစ်/ }));

    const dialog = screen.getByRole("heading", {
      name: /ပို့ဆောင်မှုအော်ဒါအသစ်/,
    }).parentElement?.parentElement as HTMLElement;

    await user.selectOptions(
      within(dialog).getAllByRole("combobox")[0],
      "1",
    );
    await user.type(
      within(dialog).getByPlaceholderText(/လက်ခံသူအမည် ရိုက်ထည့်ရန်/),
      "မောင်မောင်",
    );
    await user.type(
      within(dialog).getByPlaceholderText("09xxxxxxxxx"),
      "09998887766",
    );

    const photoInput = within(dialog).getByLabelText(
      /ပါဆယ်ပုံ/,
    ) as HTMLInputElement;
    const pdf = new File(["%PDF"], "notes.pdf", { type: "application/pdf" });
    fireEvent.change(photoInput, { target: { files: [pdf] } });

    expect(
      await within(dialog).findByText(
        "ဓာတ်ပုံဖိုင်သာ တင်နိုင်သည် (JPEG, PNG, WebP)။",
      ),
    ).toBeInTheDocument();

    const photo = new File(["fake-image"], "parcel.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(photoInput, { target: { files: [photo] } });

    const amountInputs = within(dialog).getAllByPlaceholderText("0");
    await user.type(amountInputs[0], "1000");
    await user.type(amountInputs[1], "500");

    await user.click(
      within(dialog).getByRole("button", { name: /အော်ဒါဖန်တီးရန်/ }),
    );

    await waitFor(() => {
      expect(createOrder).toHaveBeenCalled();
      expect(uploadOrderParcelPhoto).toHaveBeenCalledWith(
        2000,
        expect.any(File),
      );
    });
  });

  it("uploads and removes parcel photo from job details", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1027");

    await user.click(screen.getByRole("button", { name: "View ORD-1027" }));
    expect(
      await screen.findByRole("heading", { name: /အော်ဒါအချက်အလက်/ }),
    ).toBeInTheDocument();

    expect(screen.getByText(/ပါဆယ်ပုံ မတွဲရသေးပါ။/)).toBeInTheDocument();

    const photo = new File(["fake-image"], "parcel.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(screen.getByLabelText(/ပါဆယ်ပုံ/), {
      target: { files: [photo] },
    });

    await waitFor(() => {
      expect(uploadOrderParcelPhoto).toHaveBeenCalledWith(4, expect.any(File));
    });

    expect(await screen.findByAltText(/ပါဆယ်ပုံ/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ပုံဖယ်ရန်/ }));

    await waitFor(() => {
      expect(deleteOrderParcelPhoto).toHaveBeenCalledWith(4);
    });
  });

  it("opens the export modal from the Export button", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: /ထုတ်ယူရန်/ }));

    const dialog = await screen.findByRole("dialog", {
      name: /အော်ဒါများ ထုတ်ယူရန်/,
    });
    expect(dialog).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /ဒေါင်းလုဒ်/ }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(listShops).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          pageSize: 100,
          isActive: true,
        }),
      );
    });

    expect(within(dialog).getByRole("option", { name: /ဆိုင်အားလုံး/ })).toBeInTheDocument();
    expect(
      within(dialog).getByRole("option", { name: /^အခြေအနေအားလုံး/ }),
    ).toBeInTheDocument();
  });

  it("downloads excel when export confirm is clicked with filters", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);
    await screen.findByText("ORD-1024");

    await user.click(screen.getByRole("button", { name: /ထုတ်ယူရန်/ }));

    const dialog = await screen.findByRole("dialog", {
      name: /အော်ဒါများ ထုတ်ယူရန်/,
    });

    await waitFor(() => {
      expect(listShops).toHaveBeenCalled();
    });

    const selects = within(dialog).getAllByRole("combobox");
    // status, shop, payment type, channel, payment status
    await user.selectOptions(selects[0], "Pending");
    await user.selectOptions(selects[1], "1");
    await user.selectOptions(selects[2], "cash_paid");
    await user.selectOptions(selects[3], "delivery");
    await user.selectOptions(selects[4], "unpaid");

    await user.click(within(dialog).getByRole("button", { name: /ဒေါင်းလုဒ်/ }));

    await waitFor(() => {
      expect(exportOrdersExcel).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "pending",
          shop: 1,
          paymentType: "cash_paid",
          fulfillmentChannel: "delivery",
          paymentStatus: "unpaid",
          createdFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          createdTo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
    });

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: /အော်ဒါများ ထုတ်ယူရန်/ }),
      ).not.toBeInTheDocument();
    });
  });
});

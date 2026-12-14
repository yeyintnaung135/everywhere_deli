import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import PaymentsPage from "@/app/payments/page";
import type { ApiPayment } from "@/lib/types";
import { renderWithLanguage } from "./test-utils";

const apiPayments: ApiPayment[] = [
  {
    id: 1,
    order: 10,
    order_number: "ED-1001",
    amount: "15000.00",
    method: "cash",
    status: "completed",
    reference_number: "R-1",
    note: "First collect",
    paid_at: "2026-12-01T10:00:00Z",
    created_at: "2026-12-01T10:00:00Z",
  },
  {
    id: 2,
    order: 11,
    order_number: "ED-1002",
    amount: "4500.00",
    method: "kpay",
    status: "completed",
    reference_number: "KP-9",
    note: "",
    paid_at: "2026-12-02T10:00:00Z",
    created_at: "2026-12-02T10:00:00Z",
  },
  {
    id: 3,
    order: 12,
    order_number: "ED-1003",
    amount: "2000.00",
    method: "aya_pay",
    status: "pending",
    reference_number: "",
    note: "",
    paid_at: null,
    created_at: "2026-12-03T10:00:00Z",
  },
  {
    id: 4,
    order: 13,
    order_number: "ED-1004",
    amount: "8000.00",
    method: "cash",
    status: "completed",
    reference_number: "R-4",
    note: "",
    paid_at: "2026-12-04T10:00:00Z",
    created_at: "2026-12-04T10:00:00Z",
  },
  {
    id: 5,
    order: 14,
    order_number: "ED-1005",
    amount: "12000.00",
    method: "kpay",
    status: "completed",
    reference_number: "KP-5",
    note: "",
    paid_at: "2026-12-05T10:00:00Z",
    created_at: "2026-12-05T10:00:00Z",
  },
  {
    id: 6,
    order: 15,
    order_number: "ED-1006",
    amount: "3000.00",
    method: "cash",
    status: "failed",
    reference_number: "",
    note: "",
    paid_at: null,
    created_at: "2026-12-06T10:00:00Z",
  },
];

const listPayments = vi.fn();
const countPayments = vi.fn();

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: () => ({
    user: {
      id: 1,
      username: "admin",
      email: "admin@example.com",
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

vi.mock("@/lib/payments", () => ({
  listPayments: (...args: unknown[]) => listPayments(...args),
  countPayments: (...args: unknown[]) => countPayments(...args),
}));

function filterPayments(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  method?: string | null;
  status?: string | null;
}) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 5;
  const search = params.search?.trim().toLowerCase() ?? "";

  let rows = apiPayments;

  if (params.method) {
    rows = rows.filter((payment) => payment.method === params.method);
  }

  if (params.status) {
    rows = rows.filter((payment) => payment.status === params.status);
  }

  if (search) {
    rows = rows.filter(
      (payment) =>
        payment.order_number.toLowerCase().includes(search) ||
        payment.reference_number.toLowerCase().includes(search) ||
        payment.note.toLowerCase().includes(search),
    );
  }

  const start = (page - 1) * pageSize;

  return {
    payments: rows.slice(start, start + pageSize),
    meta: {
      count: rows.length,
      page,
      page_size: pageSize,
    },
  };
}

describe("PaymentsPage", () => {
  beforeEach(() => {
    listPayments.mockReset();
    countPayments.mockReset();

    listPayments.mockImplementation(async (params = {}) =>
      filterPayments(params),
    );

    countPayments.mockImplementation(async (params = {}) => {
      const { meta } = filterPayments({
        ...params,
        page: 1,
        pageSize: 1,
      });
      return meta.count;
    });
  });

  it("renders the default Myanmar payments heading and first page", async () => {
    renderWithLanguage(<PaymentsPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "ငွေပေးချေမှုများ" }),
    ).toBeInTheDocument();

    expect(await screen.findByText("ED-1001")).toBeInTheDocument();
    expect(screen.getByText("ED-1002")).toBeInTheDocument();
    expect(screen.queryByText("ED-1006")).not.toBeInTheDocument();
  });

  it("filters payments by search text", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<PaymentsPage />);
    await screen.findByText("ED-1001");

    await user.type(
      screen.getByPlaceholderText("အော်ဒါ၊ ကိုးကား၊ မှတ်ချက်ရှာရန်..."),
      "ED-1002",
    );

    await waitFor(() => {
      expect(listPayments).toHaveBeenCalledWith(
        expect.objectContaining({ search: "ED-1002" }),
      );
    });

    expect(await screen.findByText("ED-1002")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("ED-1001")).not.toBeInTheDocument();
    });
  });

  it("opens the payment details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<PaymentsPage />);
    await screen.findByText("ED-1001");

    await user.click(screen.getByRole("button", { name: "View ED-1001" }));

    expect(
      screen.getByRole("heading", { name: "ငွေပေးချေမှုအချက်အလက်" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("R-1").length).toBeGreaterThan(0);
    expect(screen.getByText("First collect")).toBeInTheDocument();
  });
});

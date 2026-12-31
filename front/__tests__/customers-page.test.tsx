import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import CustomersPage from "@/app/customers/page";
import type { ApiCustomer } from "@/lib/types";
import { mapCustomer } from "@/lib/types";
import { renderWithLanguage } from "./test-utils";

const apiCustomers: ApiCustomer[] = [
  {
    id: 1001,
    name: "Aung Aung",
    phone: "09 123456789",
    address: "Yangon, Myanmar",
    note: "aung@example.com",
    is_active: true,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: 1002,
    name: "Su Su",
    phone: "09 987654321",
    address: "Mandalay, Myanmar",
    note: "susu@example.com",
    is_active: true,
    created_at: "2026-11-28T00:00:00Z",
    updated_at: "2026-11-28T00:00:00Z",
  },
  {
    id: 1003,
    name: "Mg Mg",
    phone: "09 456789123",
    address: "Bago, Myanmar",
    note: "mgmg@example.com",
    is_active: false,
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-20T00:00:00Z",
  },
  {
    id: 1004,
    name: "Hla Hla",
    phone: "09 789123456",
    address: "Yangon, Myanmar",
    note: "hlahla@example.com",
    is_active: true,
    created_at: "2026-11-15T00:00:00Z",
    updated_at: "2026-11-15T00:00:00Z",
  },
  {
    id: 1005,
    name: "Kyaw Kyaw",
    phone: "09 321654987",
    address: "Naypyidaw, Myanmar",
    note: "kyaw@example.com",
    is_active: false,
    created_at: "2026-11-10T00:00:00Z",
    updated_at: "2026-11-10T00:00:00Z",
  },
  {
    id: 1006,
    name: "Mya Mya",
    phone: "09 222333444",
    address: "Yangon, Myanmar",
    note: "mya@example.com",
    is_active: true,
    created_at: "2026-11-08T00:00:00Z",
    updated_at: "2026-11-08T00:00:00Z",
  },
];

const listCustomers = vi.fn();
const createCustomer = vi.fn();
const countCustomers = vi.fn();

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

vi.mock("@/lib/customers", () => ({
  listCustomers: (...args: unknown[]) => listCustomers(...args),
  createCustomer: (...args: unknown[]) => createCustomer(...args),
  countCustomers: (...args: unknown[]) => countCustomers(...args),
}));

function filterCustomers(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean | null;
}) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 5;
  const search = params.search?.trim().toLowerCase() ?? "";

  let rows = apiCustomers;

  if (params.isActive === true) {
    rows = rows.filter((customer) => customer.is_active);
  } else if (params.isActive === false) {
    rows = rows.filter((customer) => !customer.is_active);
  }

  if (search) {
    rows = rows.filter(
      (customer) =>
        customer.name.toLowerCase().includes(search) ||
        customer.phone.includes(search) ||
        String(customer.id).includes(search),
    );
  }

  const start = (page - 1) * pageSize;

  return {
    customers: rows.slice(start, start + pageSize).map(mapCustomer),
    meta: {
      count: rows.length,
      page,
      page_size: pageSize,
    },
  };
}

describe("CustomersPage", () => {
  beforeEach(() => {
    listCustomers.mockReset();
    createCustomer.mockReset();
    countCustomers.mockReset();

    listCustomers.mockImplementation(async (params = {}) =>
      filterCustomers(params),
    );

    countCustomers.mockImplementation(async (params = {}) => {
      const { meta } = filterCustomers({
        ...params,
        page: 1,
        pageSize: 1,
      });
      return meta.count;
    });

    createCustomer.mockImplementation(async (input) =>
      mapCustomer({
        id: 2000,
        name: input.name,
        phone: input.phone,
        address: input.address ?? "",
        note: input.note ?? "",
        is_active: true,
        created_at: "2026-12-08T00:00:00Z",
        updated_at: "2026-12-08T00:00:00Z",
      }),
    );
  });

  it("renders the default Myanmar customers heading and first page", async () => {
    renderWithLanguage(<CustomersPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /ဖောက်သည်များ/ }),
    ).toBeInTheDocument();

    expect(await screen.findByText("1001")).toBeInTheDocument();
    expect(screen.getByText("Aung Aung")).toBeInTheDocument();
    expect(screen.queryByText("1006")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(listCustomers).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          pageSize: 5,
          search: "",
          isActive: null,
        }),
      );
    });
  });

  it("filters customers by search text", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<CustomersPage />);
    await screen.findByText("1001");

    await user.type(
      screen.getByPlaceholderText(/အမည် သို့ ဖုန်းနံပါတ်ရှာရန်\.\.\./),
      "Su Su",
    );

    await waitFor(() => {
      expect(listCustomers).toHaveBeenCalledWith(
        expect.objectContaining({ search: "Su Su" }),
      );
    });

    expect(await screen.findByText("1002")).toBeInTheDocument();
    expect(screen.getByText("Su Su")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("1001")).not.toBeInTheDocument();
    });
  });

  it("filters customers by inactive status", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<CustomersPage />);
    await screen.findByText("1001");

    await user.selectOptions(screen.getAllByRole("combobox")[0], "Inactive");

    expect(await screen.findByText("Mg Mg")).toBeInTheDocument();
    expect(screen.queryByText("Aung Aung")).not.toBeInTheDocument();
  });

  it("opens the customer details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<CustomersPage />);
    await screen.findByText("1001");

    await user.click(screen.getByRole("button", { name: "View Aung Aung" }));

    expect(
      screen.getByRole("heading", { name: /ဖောက်သည်အချက်အလက်/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("aung@example.com").length).toBeGreaterThan(1);
    expect(screen.getByText("Yangon, Myanmar")).toBeInTheDocument();
    expect(screen.getByText("မြို့ (City)")).toBeInTheDocument();
    expect(screen.getByText("မြို့နယ် (Township)")).toBeInTheDocument();
    expect(screen.getAllByText(/Yangon/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("creates a customer through the add modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<CustomersPage />);
    await screen.findByText("1001");

    await user.click(screen.getByRole("button", { name: /ဖောက်သည်အသစ်/ }));

    const dialog = screen.getByRole("heading", { name: /ဖောက်သည်အသစ်/ })
      .parentElement?.parentElement as HTMLElement;

    expect(within(dialog).getAllByDisplayValue(/Yangon/)).toHaveLength(2);

    await user.type(within(dialog).getAllByRole("textbox")[0], "New Customer");
    await user.type(within(dialog).getAllByRole("textbox")[1], "09 111111111");

    const townshipSelect = within(dialog).getAllByRole("combobox")[1];
    await user.click(townshipSelect);
    await user.clear(townshipSelect);
    await user.type(townshipSelect, "San");
    await user.click(within(dialog).getByRole("option", { name: /Sanchaung/ }));

    await user.click(within(dialog).getByRole("button", { name: /သိမ်းရန်/ }));

    await waitFor(() => {
      expect(createCustomer).toHaveBeenCalledWith({
        name: "New Customer",
        phone: "09 111111111",
        address: "",
        city: "Yangon",
        township: "Sanchaung",
        note: "",
      });
    });
  });
});

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ShopsPage from "@/app/shops/page";
import type { ApiShop } from "@/lib/types";
import { renderWithLanguage } from "./test-utils";

const apiShops: ApiShop[] = [
  {
    id: 1,
    name: "Ezee Hub",
    phone: "09111111111",
    address: "Sanchaung",
    note: "Partner OS",
    is_active: true,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: 2,
    name: "Junior",
    phone: "09222222222",
    address: "Kamayut",
    note: "",
    is_active: true,
    created_at: "2026-11-28T00:00:00Z",
    updated_at: "2026-11-28T00:00:00Z",
  },
  {
    id: 3,
    name: "NuAura",
    phone: "",
    address: "Hlaing",
    note: "",
    is_active: false,
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-20T00:00:00Z",
  },
  {
    id: 4,
    name: "Candy & Peach TK",
    phone: "09333333333",
    address: "Tamwe",
    note: "",
    is_active: true,
    created_at: "2026-11-15T00:00:00Z",
    updated_at: "2026-11-15T00:00:00Z",
  },
  {
    id: 5,
    name: "Sport Series",
    phone: "09444444444",
    address: "Insein",
    note: "",
    is_active: false,
    created_at: "2026-11-10T00:00:00Z",
    updated_at: "2026-11-10T00:00:00Z",
  },
  {
    id: 6,
    name: "Jade Os",
    phone: "09555555555",
    address: "Yankin",
    note: "",
    is_active: true,
    created_at: "2026-11-08T00:00:00Z",
    updated_at: "2026-11-08T00:00:00Z",
  },
];

const listShops = vi.fn();
const createShop = vi.fn();
const deleteShop = vi.fn();
const restoreShop = vi.fn();
const countShops = vi.fn();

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

vi.mock("@/lib/shops", () => ({
  listShops: (...args: unknown[]) => listShops(...args),
  createShop: (...args: unknown[]) => createShop(...args),
  deleteShop: (...args: unknown[]) => deleteShop(...args),
  restoreShop: (...args: unknown[]) => restoreShop(...args),
  countShops: (...args: unknown[]) => countShops(...args),
}));

function filterShops(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean | null;
}) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 5;
  const search = params.search?.trim().toLowerCase() ?? "";

  let rows = apiShops;

  if (params.isActive === true) {
    rows = rows.filter((shop) => shop.is_active);
  } else if (params.isActive === false) {
    rows = rows.filter((shop) => !shop.is_active);
  }

  if (search) {
    rows = rows.filter(
      (shop) =>
        shop.name.toLowerCase().includes(search) ||
        shop.phone.includes(search) ||
        String(shop.id).includes(search),
    );
  }

  const start = (page - 1) * pageSize;

  return {
    shops: rows.slice(start, start + pageSize),
    meta: {
      count: rows.length,
      page,
      page_size: pageSize,
    },
  };
}

describe("ShopsPage", () => {
  beforeEach(() => {
    listShops.mockReset();
    createShop.mockReset();
    deleteShop.mockReset();
    restoreShop.mockReset();
    countShops.mockReset();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    listShops.mockImplementation(async (params = {}) => filterShops(params));

    countShops.mockImplementation(async (params = {}) => {
      const { meta } = filterShops({
        ...params,
        page: 1,
        pageSize: 1,
      });
      return meta.count;
    });

    createShop.mockImplementation(async (input) => ({
      id: 2000,
      name: input.name,
      phone: input.phone ?? "",
      address: input.address ?? "",
      note: input.note ?? "",
      is_active: true,
      created_at: "2026-12-08T00:00:00Z",
      updated_at: "2026-12-08T00:00:00Z",
    }));

    deleteShop.mockImplementation(async (id: number) => {
      const shop = apiShops.find((row) => row.id === id) ?? apiShops[0];
      return { ...shop, is_active: false };
    });

    restoreShop.mockImplementation(async (id: number) => {
      const shop = apiShops.find((row) => row.id === id) ?? apiShops[0];
      return { ...shop, is_active: true };
    });
  });

  it("renders the default Myanmar shops heading and first page", async () => {
    renderWithLanguage(<ShopsPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /ဆိုင်များ/ }),
    ).toBeInTheDocument();

    expect(await screen.findByText("Ezee Hub")).toBeInTheDocument();
    expect(screen.getByText("Junior")).toBeInTheDocument();
    expect(screen.getByText("Jade Os")).toBeInTheDocument();
    expect(screen.queryByText("NuAura")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(listShops).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          pageSize: 5,
          search: "",
          isActive: true,
        }),
      );
    });
  });

  it("filters shops by search text", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ShopsPage />);
    await screen.findByText("Ezee Hub");

    await user.type(
      screen.getByPlaceholderText(/အမည် သို့ ဖုန်းနံပါတ်ရှာရန်\.\.\./),
      "Junior",
    );

    await waitFor(() => {
      expect(listShops).toHaveBeenCalledWith(
        expect.objectContaining({ search: "Junior" }),
      );
    });

    expect(await screen.findByText("Junior")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Ezee Hub")).not.toBeInTheDocument();
    });
  });

  it("opens the shop details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ShopsPage />);
    await screen.findByText("Ezee Hub");

    await user.click(screen.getByRole("button", { name: "View Ezee Hub" }));

    expect(
      screen.getByRole("heading", { name: /ဆိုင်အချက်အလက်/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Sanchaung").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("creates a shop through the add modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ShopsPage />);
    await screen.findByText("Ezee Hub");

    await user.click(screen.getByRole("button", { name: /ဆိုင်အသစ်/ }));

    const dialog = screen.getByRole("heading", { name: /ဆိုင်အသစ်/ })
      .parentElement?.parentElement as HTMLElement;

    await user.type(within(dialog).getAllByRole("textbox")[0], "New Shop");
    await user.type(within(dialog).getAllByRole("textbox")[1], "09666666666");
    await user.click(within(dialog).getByRole("button", { name: /သိမ်းရန်/ }));

    await waitFor(() => {
      expect(createShop).toHaveBeenCalledWith({
        name: "New Shop",
        phone: "09666666666",
        address: "",
        note: "",
      });
    });
  });

  it("soft-deletes a shop from the details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ShopsPage />);
    await screen.findByText("Ezee Hub");

    await user.click(screen.getByRole("button", { name: "View Ezee Hub" }));
    await user.click(screen.getByRole("button", { name: /ဖျက်ရန်/ }));

    await waitFor(() => {
      expect(deleteShop).toHaveBeenCalledWith(1);
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: /ဆိုင်အချက်အလက်/ }),
      ).not.toBeInTheDocument();
    });
  });

  it("filters to inactive shops when the inactive metric is clicked", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ShopsPage />);
    await screen.findByText("Ezee Hub");

    await user.click(
      screen.getByRole("button", { name: /အသုံးမပြုသောဆိုင်/i }),
    );

    await waitFor(() => {
      expect(listShops).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: false }),
      );
    });

    expect(await screen.findByText("NuAura")).toBeInTheDocument();
    expect(screen.queryByText("Ezee Hub")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /အသုံးမပြုသောဆိုင်/ }),
    ).toBeInTheDocument();
  });

  it("restores an inactive shop from the details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ShopsPage />);
    await screen.findByText("Ezee Hub");

    await user.click(
      screen.getByRole("button", { name: /အသုံးမပြုသောဆိုင်/i }),
    );
    await screen.findByText("NuAura");

    await user.click(screen.getByRole("button", { name: "View NuAura" }));
    await user.click(screen.getByRole("button", { name: /ပြန်ဖွင့်ရန်/ }));

    await waitFor(() => {
      expect(restoreShop).toHaveBeenCalledWith(3);
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: /ဆိုင်အချက်အလက်/ }),
      ).not.toBeInTheDocument();
    });
  });
});

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ProductsPage from "@/app/products/page";
import { ApiError } from "@/lib/api";
import type { ApiProduct } from "@/lib/types";
import { renderWithLanguage } from "./test-utils";

const apiProducts: ApiProduct[] = [
  {
    id: 1,
    name: "Chicken Curry",
    sku: "CHK-001",
    description: "Spicy chicken curry pack",
    price: "8500.00",
    is_active: true,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: 2,
    name: "Fish Paste",
    sku: "FSH-002",
    description: "Traditional fish paste",
    price: "4200.00",
    is_active: true,
    created_at: "2026-11-28T00:00:00Z",
    updated_at: "2026-11-28T00:00:00Z",
  },
  {
    id: 3,
    name: "Dried Shrimp",
    sku: "SHR-003",
    description: "",
    price: "15000.00",
    is_active: false,
    created_at: "2026-11-20T00:00:00Z",
    updated_at: "2026-11-20T00:00:00Z",
  },
  {
    id: 4,
    name: "Rice Bundle",
    sku: "RCE-004",
    description: "5kg jasmine rice",
    price: "12000.00",
    is_active: true,
    created_at: "2026-11-15T00:00:00Z",
    updated_at: "2026-11-15T00:00:00Z",
  },
  {
    id: 5,
    name: "Tea Leaf Salad Mix",
    sku: "TEA-005",
    description: "Ready salad mix",
    price: "6500.00",
    is_active: false,
    created_at: "2026-11-10T00:00:00Z",
    updated_at: "2026-11-10T00:00:00Z",
  },
  {
    id: 6,
    name: "Pickled Mango",
    sku: "MNG-006",
    description: "Sweet pickled mango",
    price: "3000.00",
    is_active: true,
    created_at: "2026-11-08T00:00:00Z",
    updated_at: "2026-11-08T00:00:00Z",
  },
];

const listProducts = vi.fn();
const createProduct = vi.fn();
const updateProduct = vi.fn();
const deleteProduct = vi.fn();
const countProducts = vi.fn();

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

vi.mock("@/lib/products", () => ({
  listProducts: (...args: unknown[]) => listProducts(...args),
  createProduct: (...args: unknown[]) => createProduct(...args),
  updateProduct: (...args: unknown[]) => updateProduct(...args),
  deleteProduct: (...args: unknown[]) => deleteProduct(...args),
  countProducts: (...args: unknown[]) => countProducts(...args),
}));

function filterProducts(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean | null;
}) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 5;
  const search = params.search?.trim().toLowerCase() ?? "";

  let rows = apiProducts;

  if (params.isActive === true) {
    rows = rows.filter((product) => product.is_active);
  } else if (params.isActive === false) {
    rows = rows.filter((product) => !product.is_active);
  }

  if (search) {
    rows = rows.filter(
      (product) =>
        product.name.toLowerCase().includes(search) ||
        product.sku.toLowerCase().includes(search) ||
        String(product.id).includes(search),
    );
  }

  const start = (page - 1) * pageSize;

  return {
    products: rows.slice(start, start + pageSize),
    meta: {
      count: rows.length,
      page,
      page_size: pageSize,
    },
  };
}

describe("ProductsPage", () => {
  beforeEach(() => {
    listProducts.mockReset();
    createProduct.mockReset();
    updateProduct.mockReset();
    deleteProduct.mockReset();
    countProducts.mockReset();

    listProducts.mockImplementation(async (params = {}) =>
      filterProducts(params),
    );

    countProducts.mockImplementation(async (params = {}) => {
      const { meta } = filterProducts({
        ...params,
        page: 1,
        pageSize: 1,
      });
      return meta.count;
    });

    createProduct.mockImplementation(async (input) => ({
      id: 2000,
      name: input.name,
      sku: input.sku,
      description: input.description ?? "",
      price: input.price,
      is_active: input.is_active ?? true,
      created_at: "2026-12-08T00:00:00Z",
      updated_at: "2026-12-08T00:00:00Z",
    }));

    updateProduct.mockImplementation(async (id, input) => {
      const existing = apiProducts.find((product) => product.id === id)!;
      return {
        ...existing,
        ...input,
        updated_at: "2026-12-08T00:00:00Z",
      };
    });

    deleteProduct.mockResolvedValue(apiProducts[0]);
  });

  it("renders the default Myanmar products heading and first page", async () => {
    renderWithLanguage(<ProductsPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /ကုန်ပစ္စည်းများ/ }),
    ).toBeInTheDocument();

    expect(await screen.findByText("Chicken Curry")).toBeInTheDocument();
    expect(screen.getByText("CHK-001")).toBeInTheDocument();
    expect(screen.queryByText("Pickled Mango")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(listProducts).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          pageSize: 5,
          search: "",
          isActive: null,
        }),
      );
    });
  });

  it("filters products by search text", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ProductsPage />);
    await screen.findByText("Chicken Curry");

    await user.type(
      screen.getByPlaceholderText(/အမည် သို့ SKU ရှာရန်\.\.\./),
      "Fish Paste",
    );

    await waitFor(() => {
      expect(listProducts).toHaveBeenCalledWith(
        expect.objectContaining({ search: "Fish Paste" }),
      );
    });

    expect(await screen.findByText("Fish Paste")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Chicken Curry")).not.toBeInTheDocument();
    });
  });

  it("filters products by inactive status", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ProductsPage />);
    await screen.findByText("Chicken Curry");

    await user.selectOptions(screen.getAllByRole("combobox")[0], "Inactive");

    expect(await screen.findByText("Dried Shrimp")).toBeInTheDocument();
    expect(screen.queryByText("Chicken Curry")).not.toBeInTheDocument();
  });

  it("opens the product details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ProductsPage />);
    await screen.findByText("Chicken Curry");

    await user.click(
      screen.getByRole("button", { name: "View Chicken Curry" }),
    );

    expect(
      screen.getByRole("heading", { name: /ကုန်ပစ္စည်းအချက်အလက်/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("CHK-001").length).toBeGreaterThan(1);
    expect(
      screen.getAllByText("Spicy chicken curry pack").length,
    ).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("creates a product through the add modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ProductsPage />);
    await screen.findByText("Chicken Curry");

    await user.click(screen.getByRole("button", { name: /ကုန်ပစ္စည်းအသစ်/ }));

    const dialog = screen.getByRole("heading", { name: /ကုန်ပစ္စည်းအသစ်/ })
      .parentElement?.parentElement as HTMLElement;

    const inputs = within(dialog).getAllByRole("textbox");
    await user.type(inputs[0], "New Product");
    await user.type(inputs[1], "NEW-100");
    await user.type(inputs[2], "5000");
    await user.click(within(dialog).getByRole("button", { name: /သိမ်းရန်/ }));

    await waitFor(() => {
      expect(createProduct).toHaveBeenCalledWith({
        name: "New Product",
        sku: "NEW-100",
        price: "5000",
        description: "",
        is_active: true,
      });
    });
  });

  it("deactivates a product from the detail modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<ProductsPage />);
    await screen.findByText("Chicken Curry");

    await user.click(
      screen.getByRole("button", { name: "View Chicken Curry" }),
    );
    await user.click(screen.getByRole("button", { name: /အသုံးမပြုရန်/ }));

    await waitFor(() => {
      expect(updateProduct).toHaveBeenCalledWith(1, { is_active: false });
    });
  });

  it("surfaces a 409 delete conflict as an inline error", async () => {
    const user = userEvent.setup();
    deleteProduct.mockRejectedValueOnce(
      new ApiError("Conflict", 409, {}, null),
    );

    renderWithLanguage(<ProductsPage />);
    await screen.findByText("Chicken Curry");

    await user.click(
      screen.getByRole("button", { name: "View Chicken Curry" }),
    );
    await user.click(screen.getByRole("button", { name: /ဖျက်ရန်/ }));

    expect(
      await screen.findByText(
        /ဤကုန်ပစ္စည်းကို အော်ဒါများတွင် အသုံးပြုထားသည်။ ဖျက်မည့်အစား ပိတ်ပါ။/,
      ),
    ).toBeInTheDocument();
  });
});

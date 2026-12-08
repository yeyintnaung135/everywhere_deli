import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import Sidebar from "@/components/Sidebar";
import { renderWithLanguage } from "./test-utils";

const logout = vi.fn();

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
    logout,
    refreshUser: vi.fn(),
  }),
}));

describe("Sidebar", () => {
  it("renders Myanmar navigation by default", () => {
    renderWithLanguage(<Sidebar />);

    expect(screen.getByRole("link", { name: "ပင်မစာမျက်နှာ" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("link", { name: "အော်ဒါများ" })).toHaveAttribute(
      "href",
      "/orders",
    );
    expect(screen.getByRole("link", { name: "ဖောက်သည်များ" })).toHaveAttribute(
      "href",
      "/customers",
    );
    expect(screen.getByRole("link", { name: "ဆိုင်များ" })).toHaveAttribute(
      "href",
      "/shops",
    );
    expect(screen.getByRole("link", { name: "ကုန်ပစ္စည်းများ" })).toHaveAttribute(
      "href",
      "/products",
    );
    expect(screen.getByRole("link", { name: "အသုံးပြုသူများ" })).toHaveAttribute(
      "href",
      "/users",
    );
    expect(
      screen.queryByRole("link", { name: "ပို့ဆောင်မှုများ" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "ပစ္စည်းပြန်အပ်မှုများ" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "အစီရင်ခံစာများ" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "အကောင့်ထွက်ရန်" }),
    ).toBeInTheDocument();
  });

  it("switches navigation labels when English is selected", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<Sidebar />);

    await user.click(screen.getByRole("button", { name: "English" }));

    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Orders" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Customers" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Shops" })).toHaveAttribute(
      "href",
      "/shops",
    );
    expect(screen.getByRole("link", { name: "Products" })).toHaveAttribute(
      "href",
      "/products",
    );
    expect(
      screen.queryByRole("link", { name: "Deliveries" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Returns" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Reports" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Language")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("logs out when the logout button is clicked", async () => {
    const user = userEvent.setup();
    logout.mockReset();
    logout.mockResolvedValue(undefined);

    renderWithLanguage(<Sidebar />);

    await user.click(screen.getByRole("button", { name: "အကောင့်ထွက်ရန်" }));

    expect(logout).toHaveBeenCalledTimes(1);
  });

  it("opens and closes the mobile menu", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<Sidebar />);

    const aside = document.querySelector("aside");
    expect(aside).toHaveClass("-translate-x-full");

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    expect(aside).toHaveClass("translate-x-0");

    await user.click(screen.getAllByRole("button", { name: "Close menu" })[1]);
    expect(aside).toHaveClass("-translate-x-full");
  });
});

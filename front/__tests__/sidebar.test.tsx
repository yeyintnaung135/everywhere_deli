import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import Sidebar from "@/components/Sidebar";
import { renderWithLanguage } from "./test-utils";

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
    expect(screen.getByText("Language")).toBeInTheDocument();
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

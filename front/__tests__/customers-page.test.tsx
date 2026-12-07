import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import CustomersPage from "@/app/customers/page";
import { renderWithLanguage } from "./test-utils";

describe("CustomersPage", () => {
  it("renders the default Myanmar customers heading and first page", () => {
    renderWithLanguage(<CustomersPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "ဖောက်သည်များ" }),
    ).toBeInTheDocument();
    expect(screen.getByText("CUS-1001")).toBeInTheDocument();
    expect(screen.getByText("Aung Aung")).toBeInTheDocument();
    expect(screen.queryByText("CUS-1006")).not.toBeInTheDocument();
  });

  it("filters customers by search text", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<CustomersPage />);

    await user.type(
      screen.getByPlaceholderText("အမည် သို့ ဖုန်းနံပါတ်ရှာရန်..."),
      "Su Su",
    );

    expect(screen.getByText("CUS-1002")).toBeInTheDocument();
    expect(screen.queryByText("CUS-1001")).not.toBeInTheDocument();
  });

  it("filters customers by inactive status", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<CustomersPage />);

    await user.selectOptions(screen.getAllByRole("combobox")[0], "Inactive");

    expect(screen.getByText("Mg Mg")).toBeInTheDocument();
    expect(screen.queryByText("Aung Aung")).not.toBeInTheDocument();
  });

  it("opens the customer details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<CustomersPage />);

    await user.click(screen.getByRole("button", { name: "View Aung Aung" }));

    expect(
      screen.getByRole("heading", { name: "ဖောက်သည်အချက်အလက်" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("aung@example.com").length).toBeGreaterThan(1);
    expect(screen.getByText("Yangon, Myanmar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});

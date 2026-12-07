import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import OrdersPage from "@/app/orders/page";
import { renderWithLanguage } from "./test-utils";

describe("OrdersPage", () => {
  it("renders the default Myanmar orders heading and first page of orders", () => {
    renderWithLanguage(<OrdersPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "အော်ဒါများ" }),
    ).toBeInTheDocument();
    expect(screen.getByText("ORD-1024")).toBeInTheDocument();
    expect(screen.getByText("Aung Aung")).toBeInTheDocument();
    expect(screen.queryByText("ORD-1029")).not.toBeInTheDocument();
  });

  it("filters orders by search text", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);

    await user.type(
      screen.getByPlaceholderText("အော်ဒါရှာရန်..."),
      "Su Su",
    );

    expect(screen.getByText("ORD-1025")).toBeInTheDocument();
    expect(screen.queryByText("ORD-1024")).not.toBeInTheDocument();
    expect(screen.getByText(/1 ခု တွေ့ရှိသည်/)).toBeInTheDocument();
  });

  it("shows an empty state when no orders match", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);

    await user.type(
      screen.getByPlaceholderText("အော်ဒါရှာရန်..."),
      "missing-order",
    );

    expect(screen.getByText("အော်ဒါမတွေ့ပါ")).toBeInTheDocument();
  });

  it("opens and closes the order details modal", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);

    await user.click(screen.getByRole("button", { name: "View ORD-1024" }));

    expect(
      screen.getByRole("heading", { name: "အော်ဒါအချက်အလက်" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("09 123456789").length).toBeGreaterThan(1);

    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(
      screen.queryByRole("heading", { name: "အော်ဒါအချက်အလက်" }),
    ).not.toBeInTheDocument();
  });

  it("moves to the next page of orders", async () => {
    const user = userEvent.setup();

    renderWithLanguage(<OrdersPage />);

    await user.click(screen.getByRole("button", { name: /ရှေ့သို့/ }));

    expect(screen.getByText("ORD-1029")).toBeInTheDocument();
    expect(screen.queryByText("ORD-1024")).not.toBeInTheDocument();
  });
});

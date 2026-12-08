import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import DashboardPage from "@/app/page";
import { renderWithLanguage } from "./test-utils";

describe("DashboardPage", () => {
  it("renders the overview heading and summary stats", () => {
    renderWithLanguage(<DashboardPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Overview" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Total Orders")).toBeInTheDocument();
    expect(screen.getByText("1,284")).toBeInTheDocument();
    expect(screen.getByText("Recent Orders")).toBeInTheDocument();
    expect(screen.getByText("#ORD-1024")).toBeInTheDocument();
  });

  it("links recent orders to the orders page", () => {
    renderWithLanguage(<DashboardPage />);

    expect(screen.getByRole("link", { name: "View all" })).toHaveAttribute(
      "href",
      "/orders",
    );
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import DashboardPage from "@/app/page";

describe("DashboardPage", () => {
  it("renders the overview heading and summary stats", () => {
    render(<DashboardPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Overview" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Total Orders")).toBeInTheDocument();
    expect(screen.getByText("1,284")).toBeInTheDocument();
    expect(screen.getByText("Recent Orders")).toBeInTheDocument();
    expect(screen.getByText("#ORD-1024")).toBeInTheDocument();
  });

  it("links recent orders to the orders page", () => {
    render(<DashboardPage />);

    expect(screen.getByRole("link", { name: "View all" })).toHaveAttribute(
      "href",
      "/orders",
    );
  });
});

import { describe, expect, it } from "vitest";

import {
  buildOrdersHref,
  currentMonthDateRange,
  formatDateInput,
  formatDateRangeLabel,
  navHrefWithStoredDateRange,
  resolveDateRangeFromQuery,
  resolvePersistedDateRange,
  writeStoredDateRange,
} from "@/lib/dateRange";

describe("dateRange", () => {
  it("defaults to the current calendar month", () => {
    const now = new Date(2026, 11, 14);
    expect(currentMonthDateRange(now)).toEqual({
      createdFrom: "2026-12-01",
      createdTo: "2026-12-31",
    });
  });

  it("formats local calendar dates", () => {
    expect(formatDateInput(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("uses query dates when valid, otherwise empty until mount restore", () => {
    expect(resolveDateRangeFromQuery("2026-11-01", "2026-11-30")).toEqual({
      createdFrom: "2026-11-01",
      createdTo: "2026-11-30",
    });
    expect(resolveDateRangeFromQuery(null, null)).toEqual({
      createdFrom: "",
      createdTo: "",
    });
  });

  it("formats From - To Results label as d/m/Y", () => {
    expect(
      formatDateRangeLabel("2026-12-01", "2026-12-31"),
    ).toBe("From 01/12/2026 - To 31/12/2026 Results");
  });

  it("keeps the last stored range across pages when URL has no dates", () => {
    const now = new Date(2026, 11, 14);
    writeStoredDateRange({
      createdFrom: "2026-11-01",
      createdTo: "2026-11-30",
    });
    expect(resolvePersistedDateRange(null, null, now)).toEqual({
      createdFrom: "2026-11-01",
      createdTo: "2026-11-30",
    });
    expect(
      buildOrdersHref({
        createdFrom: "2026-11-01",
        createdTo: "2026-11-30",
      }),
    ).toBe("/orders?created_from=2026-11-01&created_to=2026-11-30");
    expect(navHrefWithStoredDateRange("/orders")).toBe(
      "/orders?created_from=2026-11-01&created_to=2026-11-30",
    );
  });

  it("returns bare nav hrefs when no date range is stored", () => {
    sessionStorage.clear();
    expect(navHrefWithStoredDateRange("/")).toBe("/");
    expect(navHrefWithStoredDateRange("/orders")).toBe("/orders");
    expect(navHrefWithStoredDateRange("/customers")).toBe("/customers");
  });
});

import { describe, expect, it } from "vitest";

import {
  buildOrdersHref,
  currentMonthDateRange,
  formatDateInput,
  formatDateRangeLabel,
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

  it("uses query dates when valid, otherwise current month", () => {
    const now = new Date(2026, 11, 14);
    expect(
      resolveDateRangeFromQuery("2026-11-01", "2026-11-30", now),
    ).toEqual({
      createdFrom: "2026-11-01",
      createdTo: "2026-11-30",
    });
    expect(resolveDateRangeFromQuery(null, null, now)).toEqual({
      createdFrom: "2026-12-01",
      createdTo: "2026-12-31",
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
  });
});

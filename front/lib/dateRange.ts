export type DateRange = {
  createdFrom: string;
  createdTo: string;
};

const STORAGE_KEY = "everywheredeli-date-range";

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Convert YYYY-MM-DD to d/m/Y for display (e.g. 01/12/2026). */
export function formatDisplayDate(isoDate: string): string {
  const value = parseDateQuery(isoDate);
  if (!value) {
    return "";
  }
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

/** Display label: "From 01/12/2026 - To 31/12/2026 Results". */
export function formatDateRangeLabel(
  createdFrom: string,
  createdTo: string,
  labels: { from: string; to: string; results: string } = {
    from: "From",
    to: "To",
    results: "Results",
  },
): string {
  const from = formatDisplayDate(createdFrom);
  const to = formatDisplayDate(createdTo);
  if (!from && !to) {
    return "";
  }

  const fromPart = from ? `${labels.from} ${from}` : labels.from;
  const toPart = to ? `${labels.to} ${to}` : labels.to;
  return `${fromPart} - ${toPart} ${labels.results}`;
}

/** First and last calendar day of the month containing `now` (local). */
export function currentMonthDateRange(now: Date = new Date()): DateRange {
  const year = now.getFullYear();
  const month = now.getMonth();
  const from = new Date(year, month, 1);
  const to = new Date(year, month + 1, 0);
  return {
    createdFrom: formatDateInput(from),
    createdTo: formatDateInput(to),
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseDateQuery(raw: string | null | undefined): string {
  const value = raw?.trim() ?? "";
  if (!DATE_RE.test(value)) {
    return "";
  }
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  return value;
}

export function readStoredDateRange(): DateRange | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<DateRange>;
    return {
      createdFrom: parseDateQuery(parsed.createdFrom),
      createdTo: parseDateQuery(parsed.createdTo),
    };
  } catch {
    return null;
  }
}

export function writeStoredDateRange(range: DateRange): void {
  if (typeof window === "undefined") {
    return;
  }

  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      createdFrom: parseDateQuery(range.createdFrom),
      createdTo: parseDateQuery(range.createdTo),
    }),
  );
}

/**
 * Resolve from URL when present; otherwise current month.
 * Callers restore from sessionStorage after mount when URL has no dates.
 */
export function resolveDateRangeFromQuery(
  fromRaw: string | null | undefined,
  toRaw: string | null | undefined,
  now: Date = new Date(),
): DateRange {
  const createdFrom = parseDateQuery(fromRaw);
  const createdTo = parseDateQuery(toRaw);
  if (createdFrom || createdTo) {
    return { createdFrom, createdTo };
  }
  return currentMonthDateRange(now);
}

/** URL first, then kept session range, else current month. */
export function resolvePersistedDateRange(
  fromRaw: string | null | undefined,
  toRaw: string | null | undefined,
  now: Date = new Date(),
): DateRange {
  const createdFrom = parseDateQuery(fromRaw);
  const createdTo = parseDateQuery(toRaw);
  if (createdFrom || createdTo) {
    return { createdFrom, createdTo };
  }

  const stored = readStoredDateRange();
  if (stored) {
    return stored;
  }

  return currentMonthDateRange(now);
}

export function buildDateRangeQuery(options: {
  createdFrom?: string;
  createdTo?: string;
  status?: string | null;
} = {}): string {
  const params = new URLSearchParams();
  if (options.status) {
    params.set("status", options.status);
  }
  if (options.createdFrom) {
    params.set("created_from", options.createdFrom);
  }
  if (options.createdTo) {
    params.set("created_to", options.createdTo);
  }
  return params.toString();
}

export function buildOrdersHref(options: {
  createdFrom?: string;
  createdTo?: string;
  status?: string | null;
} = {}): string {
  const qs = buildDateRangeQuery(options);
  return qs ? `/orders?${qs}` : "/orders";
}

export function buildDashboardHref(options: {
  createdFrom?: string;
  createdTo?: string;
} = {}): string {
  const qs = buildDateRangeQuery(options);
  return qs ? `/?${qs}` : "/";
}

/** Href for sidebar/nav that keeps the last chosen date range. */
export function navHrefWithStoredDateRange(href: string): string {
  if (href !== "/" && href !== "/orders") {
    return href;
  }

  const range = readStoredDateRange() ?? currentMonthDateRange();
  if (href === "/orders") {
    return buildOrdersHref(range);
  }
  return buildDashboardHref(range);
}

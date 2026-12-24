"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  resolveDateRangeFromQuery,
  resolvePersistedDateRange,
  writeStoredDateRange,
} from "@/lib/dateRange";

export function usePersistedDateRange() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialRange = resolveDateRangeFromQuery(
    searchParams.get("created_from"),
    searchParams.get("created_to"),
  );
  const [createdFrom, setCreatedFrom] = useState(initialRange.createdFrom);
  const [createdTo, setCreatedTo] = useState(initialRange.createdTo);
  const [ready, setReady] = useState(
    Boolean(
      searchParams.get("created_from") || searchParams.get("created_to"),
    ),
  );

  // Restore kept range / current month after mount when URL has no dates
  // (avoids SSR mismatch and Next.js prerender `new Date()` errors).
  useEffect(() => {
    const fromParam = searchParams.get("created_from");
    const toParam = searchParams.get("created_to");
    if (fromParam || toParam) {
      setReady(true);
      return;
    }

    const restored = resolvePersistedDateRange(null, null, new Date());
    setCreatedFrom(restored.createdFrom);
    setCreatedTo(restored.createdTo);
    setReady(true);
    // Only on mount / when landing without date query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) {
      return;
    }

    writeStoredDateRange({ createdFrom, createdTo });

    const params = new URLSearchParams(searchParams.toString());
    if (createdFrom) {
      params.set("created_from", createdFrom);
    } else {
      params.delete("created_from");
    }
    if (createdTo) {
      params.set("created_to", createdTo);
    } else {
      params.delete("created_to");
    }

    const qs = params.toString();
    const next = qs ? `${pathname}?${qs}` : pathname;
    const current = searchParams.toString()
      ? `${pathname}?${searchParams.toString()}`
      : pathname;
    if (next !== current) {
      router.replace(next);
    }
  }, [createdFrom, createdTo, pathname, ready, router, searchParams]);

  return {
    createdFrom,
    createdTo,
    setCreatedFrom,
    setCreatedTo,
    ready,
  };
}

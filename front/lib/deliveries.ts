import { api } from "@/lib/api";
import type { ApiListMeta } from "@/lib/types";

export type ApiDeliveryStatus =
  | "pending"
  | "assigned"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "failed"
  | "returned"
  | "cancelled";

export type ListDeliveriesParams = {
  page?: number;
  pageSize?: number;
  status?: ApiDeliveryStatus | null;
  createdFrom?: string | null;
  createdTo?: string | null;
};

type ApiDeliveryListItem = {
  id: number;
  status: ApiDeliveryStatus;
};

function buildDeliveriesQuery(params: ListDeliveriesParams): string {
  const query = new URLSearchParams();

  if (params.page != null) {
    query.set("page", String(params.page));
  }

  if (params.pageSize != null) {
    query.set("page_size", String(params.pageSize));
  }

  if (params.status) {
    query.set("status", params.status);
  }

  const createdFrom = params.createdFrom?.trim();
  if (createdFrom) {
    query.set("created_from", createdFrom);
  }

  const createdTo = params.createdTo?.trim();
  if (createdTo) {
    query.set("created_to", createdTo);
  }

  const qs = query.toString();
  return qs ? `/deliveries/?${qs}` : "/deliveries/";
}

export async function countDeliveries(
  params: Omit<ListDeliveriesParams, "page" | "pageSize"> = {},
): Promise<number> {
  const { meta } = await api<ApiDeliveryListItem[]>(
    buildDeliveriesQuery({
      ...params,
      page: 1,
      pageSize: 1,
    }),
  );

  const fallback: ApiListMeta = {
    count: 0,
    page: 1,
    page_size: 1,
  };

  return (meta ?? fallback).count;
}

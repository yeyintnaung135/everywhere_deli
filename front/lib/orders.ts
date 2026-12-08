import { api } from "@/lib/api";
import {
  mapOrder,
  type ApiListMeta,
  type ApiOrder,
  type ApiOrderStatus,
  type OrderRow,
  type OrderStatusLabel,
} from "@/lib/types";

export type ListOrdersParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ApiOrderStatus | null;
};

export type ListOrdersResult = {
  orders: OrderRow[];
  meta: ApiListMeta;
};

export type CreateOrderItemInput = {
  product: number;
  quantity: string;
};

export type CreateOrderInput = {
  customer: number;
  items: CreateOrderItemInput[];
  discount_amount?: string;
  delivery_fee?: string;
  note?: string;
};

const statusFilterMap: Record<OrderStatusLabel, ApiOrderStatus> = {
  Pending: "pending",
  Processing: "processing",
  Shipping: "shipping",
  Completed: "completed",
  Cancelled: "cancelled",
};

export function uiStatusToApi(
  status: string,
): ApiOrderStatus | null {
  if (status === "All" || !status) {
    return null;
  }

  return statusFilterMap[status as OrderStatusLabel] ?? null;
}

function buildOrdersQuery(params: ListOrdersParams): string {
  const query = new URLSearchParams();

  if (params.page != null) {
    query.set("page", String(params.page));
  }

  if (params.pageSize != null) {
    query.set("page_size", String(params.pageSize));
  }

  const search = params.search?.trim();
  if (search) {
    query.set("search", search);
  }

  if (params.status) {
    query.set("status", params.status);
  }

  const qs = query.toString();
  return qs ? `/orders/?${qs}` : "/orders/";
}

export async function listOrders(
  params: ListOrdersParams = {},
): Promise<ListOrdersResult> {
  const { data, meta } = await api<ApiOrder[]>(buildOrdersQuery(params));

  return {
    orders: data.map(mapOrder),
    meta: meta ?? {
      count: data.length,
      page: params.page ?? 1,
      page_size: params.pageSize ?? data.length,
    },
  };
}

export async function createOrder(
  input: CreateOrderInput,
): Promise<OrderRow> {
  const payload: Record<string, unknown> = {
    customer: input.customer,
    items: input.items.map((item) => ({
      product: item.product,
      quantity: item.quantity,
    })),
  };

  if (input.discount_amount != null && input.discount_amount !== "") {
    payload.discount_amount = input.discount_amount;
  }

  if (input.delivery_fee != null && input.delivery_fee !== "") {
    payload.delivery_fee = input.delivery_fee;
  }

  const note = input.note?.trim();
  if (note) {
    payload.note = note;
  }

  const { data } = await api<ApiOrder>("/orders/", {
    method: "POST",
    json: payload,
  });

  return mapOrder(data);
}

export async function countOrders(
  params: Omit<ListOrdersParams, "page" | "pageSize"> = {},
): Promise<number> {
  const { meta } = await listOrders({
    ...params,
    page: 1,
    pageSize: 1,
  });

  return meta.count;
}

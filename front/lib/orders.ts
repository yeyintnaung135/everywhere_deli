import { api } from "@/lib/api";
import {
  mapOrder,
  type ApiFulfillmentChannel,
  type ApiListMeta,
  type ApiOrder,
  type ApiOrderPaymentType,
  type ApiOrderStatus,
  type OrderRow,
  type OrderStatusLabel,
} from "@/lib/types";

export type ListOrdersParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ApiOrderStatus | null;
  shop?: number | null;
  paymentType?: ApiOrderPaymentType | null;
  fulfillmentChannel?: ApiFulfillmentChannel | null;
};

export type ListOrdersResult = {
  orders: OrderRow[];
  meta: ApiListMeta;
};

export type CreateOrderInput = {
  shop: number;
  customer: number;
  pickup_date?: string;
  original_amount?: string;
  delivery_fee?: string;
  total_amount?: string;
  payment_type?: ApiOrderPaymentType;
  fulfillment_channel?: ApiFulfillmentChannel;
  note?: string;
};

const statusFilterMap: Record<OrderStatusLabel, ApiOrderStatus> = {
  Pending: "pending",
  Processing: "processing",
  Shipping: "shipping",
  Completed: "completed",
  Cancelled: "cancelled",
};

export function uiStatusToApi(status: string): ApiOrderStatus | null {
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

  if (params.shop != null) {
    query.set("shop", String(params.shop));
  }

  if (params.paymentType) {
    query.set("payment_type", params.paymentType);
  }

  if (params.fulfillmentChannel) {
    query.set("fulfillment_channel", params.fulfillmentChannel);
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
    shop: input.shop,
    customer: input.customer,
  };

  if (input.pickup_date) {
    payload.pickup_date = input.pickup_date;
  }

  if (input.original_amount != null && input.original_amount !== "") {
    payload.original_amount = input.original_amount;
  }

  if (input.delivery_fee != null && input.delivery_fee !== "") {
    payload.delivery_fee = input.delivery_fee;
  }

  if (input.total_amount != null && input.total_amount !== "") {
    payload.total_amount = input.total_amount;
  }

  if (input.payment_type) {
    payload.payment_type = input.payment_type;
  }

  if (input.fulfillment_channel) {
    payload.fulfillment_channel = input.fulfillment_channel;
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

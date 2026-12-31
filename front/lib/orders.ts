import { api, apiBlob, downloadBlob } from "@/lib/api";
import {
  mapOrder,
  type ApiFulfillmentChannel,
  type ApiListMeta,
  type ApiOrder,
  type ApiOrderPaymentType,
  type ApiOrderStatus,
  type ApiPaymentStatus,
  type OrderRow,
  type OrderStatusLabel,
} from "@/lib/types";

export type ListOrdersParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ApiOrderStatus | null;
  excludeStatus?: ApiOrderStatus | null;
  shop?: number | null;
  paymentType?: ApiOrderPaymentType | null;
  paymentStatus?: ApiPaymentStatus | null;
  fulfillmentChannel?: ApiFulfillmentChannel | null;
  createdFrom?: string | null;
  createdTo?: string | null;
};

export type ExportOrdersParams = Omit<ListOrdersParams, "page" | "pageSize">;

export type ListOrdersResult = {
  orders: OrderRow[];
  meta: ApiListMeta;
};

export type CreateOrderInput = {
  shop: number;
  customer?: number;
  receiver_name?: string;
  receiver_phone?: string;
  receiver_phone2?: string;
  receiver_address?: string;
  receiver_city?: string;
  receiver_township?: string;
  pickup_date?: string;
  delivery_date?: string | null;
  original_amount?: string;
  delivery_fee?: string;
  total_amount?: string;
  royal_amount?: string;
  payment_type?: ApiOrderPaymentType;
  fulfillment_channel?: ApiFulfillmentChannel;
  note?: string;
};

const statusFilterMap: Record<OrderStatusLabel, ApiOrderStatus> = {
  Pending: "pending",
  Confirmed: "confirmed",
  Processing: "processing",
  Shipping: "shipping",
  Completed: "completed",
  Cancelled: "cancelled",
};

export const UI_ORDER_STATUS_FILTERS = [
  "All",
  "Pending",
  "Confirmed",
  "Processing",
  "Shipping",
  "Completed",
  "Cancelled",
] as const;

export type UiOrderStatusFilter = (typeof UI_ORDER_STATUS_FILTERS)[number];

/**
 * Parse `?status=` for the orders UI. Only allowlisted labels are accepted;
 * anything else (including SQL/XSS-looking values) falls back to All.
 */
export function parseUiStatusFromQuery(
  raw: string | null | undefined,
): UiOrderStatusFilter {
  const value = raw?.trim() ?? "";
  if (!value || value.length > 32) {
    return "All";
  }

  // Letters only (UI labels like Pending) — reject punctuation / SQL tokens.
  if (!/^[A-Za-z]+$/.test(value)) {
    return "All";
  }

  const match = UI_ORDER_STATUS_FILTERS.find(
    (item) => item.toLowerCase() === value.toLowerCase(),
  );

  return match ?? "All";
}

export function uiStatusToApi(status: string): ApiOrderStatus | null {
  if (status === "All" || !status) {
    return null;
  }

  return statusFilterMap[status as OrderStatusLabel] ?? null;
}

export const ALL_ORDER_STATUSES: ApiOrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipping",
  "completed",
  "cancelled",
];

export async function updateOrderStatus(
  orderId: number,
  status: ApiOrderStatus,
): Promise<OrderRow> {
  const { data } = await api<ApiOrder>(`/orders/${orderId}/status/`, {
    method: "POST",
    json: { status },
  });

  return mapOrder(data);
}

export async function cancelOrder(orderId: number): Promise<OrderRow> {
  const { data } = await api<ApiOrder>(`/orders/${orderId}/cancel/`, {
    method: "POST",
  });

  return mapOrder(data);
}

const ALLOWED_PARCEL_PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ALLOWED_PARCEL_PHOTO_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
]);

export const MAX_PARCEL_PHOTO_BYTES = 5 * 1024 * 1024;

export function isAllowedParcelPhoto(file: File): boolean {
  const name = file.name.toLowerCase();
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
  const typeOk = ALLOWED_PARCEL_PHOTO_TYPES.has(file.type);
  const extensionOk = ALLOWED_PARCEL_PHOTO_EXTENSIONS.has(extension);
  return typeOk && extensionOk && file.size <= MAX_PARCEL_PHOTO_BYTES;
}

export async function uploadOrderParcelPhoto(
  orderId: number,
  file: File,
): Promise<OrderRow> {
  const form = new FormData();
  form.append("parcel_photo", file);

  const { data } = await api<ApiOrder>(`/orders/${orderId}/parcel-photo/`, {
    method: "POST",
    body: form,
  });

  return mapOrder(data);
}

export async function deleteOrderParcelPhoto(
  orderId: number,
): Promise<OrderRow> {
  const { data } = await api<ApiOrder>(`/orders/${orderId}/parcel-photo/`, {
    method: "DELETE",
  });

  return mapOrder(data);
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
  } else if (params.excludeStatus) {
    query.set("exclude_status", params.excludeStatus);
  }

  if (params.shop != null) {
    query.set("shop", String(params.shop));
  }

  if (params.paymentType) {
    query.set("payment_type", params.paymentType);
  }

  if (params.paymentStatus) {
    query.set("payment_status", params.paymentStatus);
  }

  if (params.fulfillmentChannel) {
    query.set("fulfillment_channel", params.fulfillmentChannel);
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
  return qs ? `/orders/?${qs}` : "/orders/";
}

function buildOrdersExportQuery(params: ExportOrdersParams): string {
  const query = new URLSearchParams();

  const search = params.search?.trim();
  if (search) {
    query.set("search", search);
  }

  if (params.status) {
    query.set("status", params.status);
  } else if (params.excludeStatus) {
    query.set("exclude_status", params.excludeStatus);
  }

  if (params.shop != null) {
    query.set("shop", String(params.shop));
  }

  if (params.paymentType) {
    query.set("payment_type", params.paymentType);
  }

  if (params.paymentStatus) {
    query.set("payment_status", params.paymentStatus);
  }

  if (params.fulfillmentChannel) {
    query.set("fulfillment_channel", params.fulfillmentChannel);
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
  return qs ? `/orders/export/?${qs}` : "/orders/export/";
}

export async function exportOrdersExcel(
  params: ExportOrdersParams = {},
): Promise<void> {
  const { blob, filename } = await apiBlob(buildOrdersExportQuery(params));

  downloadBlob(blob, filename?.trim() || "orders.xlsx");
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

export async function createOrder(input: CreateOrderInput): Promise<OrderRow> {
  const payload: Record<string, unknown> = {
    shop: input.shop,
  };

  if (input.customer != null) {
    payload.customer = input.customer;
  }

  const receiverName = input.receiver_name?.trim();
  if (receiverName) {
    payload.receiver_name = receiverName;
  }

  const receiverPhone = input.receiver_phone?.trim();
  if (receiverPhone) {
    payload.receiver_phone = receiverPhone;
  }

  const receiverPhone2 = input.receiver_phone2?.trim();
  if (receiverPhone2) {
    payload.receiver_phone2 = receiverPhone2;
  }

  const receiverAddress = input.receiver_address?.trim();
  if (receiverAddress) {
    payload.receiver_address = receiverAddress;
  }

  const receiverCity = input.receiver_city?.trim();
  if (receiverCity) {
    payload.receiver_city = receiverCity;
  }

  const receiverTownship = input.receiver_township?.trim();
  if (receiverTownship) {
    payload.receiver_township = receiverTownship;
  }

  if (input.pickup_date) {
    payload.pickup_date = input.pickup_date;
  }

  if ("delivery_date" in input) {
    payload.delivery_date = input.delivery_date || null;
  }

  if (input.original_amount != null && input.original_amount !== "") {
    payload.original_amount = input.original_amount;
  }

  if (input.delivery_fee != null && input.delivery_fee !== "") {
    payload.delivery_fee = input.delivery_fee;
  }

  if (input.royal_amount != null && input.royal_amount !== "") {
    payload.royal_amount = input.royal_amount;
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

export type UpdateOrderInput = {
  shop?: number;
  receiver_name?: string;
  receiver_phone?: string;
  receiver_phone2?: string;
  receiver_address?: string;
  receiver_city?: string;
  receiver_township?: string;
  pickup_date?: string | null;
  delivery_date?: string | null;
  original_amount?: string;
  delivery_fee?: string;
  payment_type?: ApiOrderPaymentType;
  fulfillment_channel?: ApiFulfillmentChannel;
  cash_paid_at?: string | null;
  cash_paid_amount?: string;
  royal_amount?: string;
  royal_receive_date?: string | null;
  royal_payment_status?: string;
  royal_receive_amount?: string;
  note?: string;
};

export async function getOrderDetail(orderId: number): Promise<ApiOrder> {
  const { data } = await api<ApiOrder>(`/orders/${orderId}/`);
  return data;
}

export async function getOrder(orderId: number): Promise<OrderRow> {
  return mapOrder(await getOrderDetail(orderId));
}

export async function updateOrder(
  orderId: number,
  input: UpdateOrderInput,
): Promise<OrderRow> {
  const payload: Record<string, unknown> = {};

  if (input.shop != null) {
    payload.shop = input.shop;
  }

  const receiverName = input.receiver_name?.trim();
  if (receiverName) {
    payload.receiver_name = receiverName;
  }

  const receiverPhone = input.receiver_phone?.trim();
  if (receiverPhone) {
    payload.receiver_phone = receiverPhone;
  }

  if ("receiver_phone2" in input) {
    payload.receiver_phone2 = input.receiver_phone2?.trim() || "";
  }

  if ("receiver_address" in input) {
    payload.receiver_address = input.receiver_address?.trim() || "";
  }

  if ("receiver_city" in input) {
    payload.receiver_city = input.receiver_city?.trim() || "";
  }

  if ("receiver_township" in input) {
    payload.receiver_township = input.receiver_township?.trim() || "";
  }

  if ("pickup_date" in input) {
    payload.pickup_date = input.pickup_date || null;
  }

  if ("delivery_date" in input) {
    payload.delivery_date = input.delivery_date || null;
  }

  if (input.original_amount != null && input.original_amount !== "") {
    payload.original_amount = input.original_amount;
  }

  if (input.delivery_fee != null && input.delivery_fee !== "") {
    payload.delivery_fee = input.delivery_fee;
  }

  if (input.payment_type) {
    payload.payment_type = input.payment_type;
  }

  if (input.fulfillment_channel) {
    payload.fulfillment_channel = input.fulfillment_channel;
  }

  if ("cash_paid_at" in input) {
    payload.cash_paid_at = input.cash_paid_at || null;
  }

  if (input.cash_paid_amount != null && input.cash_paid_amount !== "") {
    payload.cash_paid_amount = input.cash_paid_amount;
  }

  if (input.royal_amount != null && input.royal_amount !== "") {
    payload.royal_amount = input.royal_amount;
  }

  if ("royal_receive_date" in input) {
    payload.royal_receive_date = input.royal_receive_date || null;
  }

  if (input.royal_payment_status != null) {
    payload.royal_payment_status = input.royal_payment_status;
  }

  if (input.royal_receive_amount != null && input.royal_receive_amount !== "") {
    payload.royal_receive_amount = input.royal_receive_amount;
  }

  if (input.note != null) {
    payload.note = input.note;
  }

  const { data } = await api<ApiOrder>(`/orders/${orderId}/`, {
    method: "PATCH",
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

export type OrderStats = {
  total_revenue: string;
  outstanding_debt: string;
  total_collect_amount: string;
  total_royal_charges: string;
};

export type OrderStatsParams = {
  createdFrom?: string | null;
  createdTo?: string | null;
};

export async function getOrderStats(
  params: OrderStatsParams = {},
): Promise<OrderStats> {
  const query = new URLSearchParams();
  const createdFrom = params.createdFrom?.trim();
  if (createdFrom) {
    query.set("created_from", createdFrom);
  }
  const createdTo = params.createdTo?.trim();
  if (createdTo) {
    query.set("created_to", createdTo);
  }
  const qs = query.toString();
  const { data } = await api<OrderStats>(
    qs ? `/orders/stats/?${qs}` : "/orders/stats/",
  );
  return data;
}

import { api } from "@/lib/api";
import type {
  ApiListMeta,
  ApiPayment,
  ApiPaymentMethod,
  ApiPaymentRecordStatus,
} from "@/lib/types";

export type ListPaymentsParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  order?: number | null;
  method?: ApiPaymentMethod | null;
  status?: ApiPaymentRecordStatus | null;
};

export type ListPaymentsResult = {
  payments: ApiPayment[];
  meta: ApiListMeta;
};

export type CreateOrderPaymentInput = {
  amount: string;
  method: ApiPaymentMethod;
  reference_number?: string;
  note?: string;
  status?: ApiPaymentRecordStatus;
};

function buildPaymentsQuery(params: ListPaymentsParams): string {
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

  if (params.order != null) {
    query.set("order", String(params.order));
  }

  if (params.method) {
    query.set("method", params.method);
  }

  if (params.status) {
    query.set("status", params.status);
  }

  const qs = query.toString();
  return qs ? `/payments/?${qs}` : "/payments/";
}

export async function listPayments(
  params: ListPaymentsParams = {},
): Promise<ListPaymentsResult> {
  const { data, meta } = await api<ApiPayment[]>(buildPaymentsQuery(params));

  return {
    payments: data,
    meta: meta ?? {
      count: data.length,
      page: params.page ?? 1,
      page_size: params.pageSize ?? data.length,
    },
  };
}

export async function listOrderPayments(
  orderId: number,
  params: Omit<ListPaymentsParams, "order"> = {},
): Promise<ListPaymentsResult> {
  const query = new URLSearchParams();

  if (params.page != null) {
    query.set("page", String(params.page));
  }

  if (params.pageSize != null) {
    query.set("page_size", String(params.pageSize));
  }

  if (params.method) {
    query.set("method", params.method);
  }

  if (params.status) {
    query.set("status", params.status);
  }

  const qs = query.toString();
  const path = qs
    ? `/orders/${orderId}/payments/?${qs}`
    : `/orders/${orderId}/payments/`;

  const { data, meta } = await api<ApiPayment[]>(path);

  return {
    payments: data,
    meta: meta ?? {
      count: data.length,
      page: params.page ?? 1,
      page_size: params.pageSize ?? data.length,
    },
  };
}

export async function createOrderPayment(
  orderId: number,
  input: CreateOrderPaymentInput,
): Promise<ApiPayment> {
  const payload: Record<string, string> = {
    amount: input.amount.trim(),
    method: input.method,
  };

  if (input.status) {
    payload.status = input.status;
  }

  const reference = input.reference_number?.trim();
  if (reference) {
    payload.reference_number = reference;
  }

  const note = input.note?.trim();
  if (note) {
    payload.note = note;
  }

  const { data } = await api<ApiPayment>(`/orders/${orderId}/payments/`, {
    method: "POST",
    json: payload,
  });

  return data;
}

export async function countPayments(
  params: Omit<ListPaymentsParams, "page" | "pageSize"> = {},
): Promise<number> {
  const { meta } = await listPayments({
    ...params,
    page: 1,
    pageSize: 1,
  });

  return meta.count;
}

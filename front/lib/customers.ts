import { api } from "@/lib/api";
import {
  DEFAULT_LOCATION,
  mapCustomer,
  type ApiCustomer,
  type ApiListMeta,
  type CustomerRow,
} from "@/lib/types";

export type ListCustomersParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean | null;
};

export type ListCustomersResult = {
  customers: CustomerRow[];
  meta: ApiListMeta;
};

export type CreateCustomerInput = {
  name: string;
  phone: string;
  address?: string;
  city?: string;
  township?: string;
  note?: string;
};

function buildCustomersQuery(params: ListCustomersParams): string {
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

  if (params.isActive === true) {
    query.set("is_active", "true");
  } else if (params.isActive === false) {
    query.set("is_active", "false");
  }

  const qs = query.toString();
  return qs ? `/customers/?${qs}` : "/customers/";
}

export async function listCustomers(
  params: ListCustomersParams = {},
): Promise<ListCustomersResult> {
  const { data, meta } = await api<ApiCustomer[]>(buildCustomersQuery(params));

  return {
    customers: data.map(mapCustomer),
    meta: meta ?? {
      count: data.length,
      page: params.page ?? 1,
      page_size: params.pageSize ?? data.length,
    },
  };
}

export async function createCustomer(
  input: CreateCustomerInput,
): Promise<CustomerRow> {
  const payload: Record<string, string> = {
    name: input.name.trim(),
    phone: input.phone.trim(),
  };

  const address = input.address?.trim();
  if (address) {
    payload.address = address;
  }

  payload.city = input.city?.trim() || DEFAULT_LOCATION;
  payload.township = input.township?.trim() || DEFAULT_LOCATION;

  const note = input.note?.trim();
  if (note) {
    payload.note = note;
  }

  const { data } = await api<ApiCustomer>("/customers/", {
    method: "POST",
    json: payload,
  });

  return mapCustomer(data);
}

export async function countCustomers(
  params: Omit<ListCustomersParams, "page" | "pageSize"> = {},
): Promise<number> {
  const { meta } = await listCustomers({
    ...params,
    page: 1,
    pageSize: 1,
  });

  return meta.count;
}

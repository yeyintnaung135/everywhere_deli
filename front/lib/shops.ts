import { api } from "@/lib/api";
import type { ApiListMeta, ApiShop } from "@/lib/types";

export type ListShopsParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean | null;
};

export type ListShopsResult = {
  shops: ApiShop[];
  meta: ApiListMeta;
};

export type CreateShopInput = {
  name: string;
  phone?: string;
  address?: string;
  note?: string;
};

function buildShopsQuery(params: ListShopsParams): string {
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
  return qs ? `/shops/?${qs}` : "/shops/";
}

export async function listShops(
  params: ListShopsParams = {},
): Promise<ListShopsResult> {
  const { data, meta } = await api<ApiShop[]>(buildShopsQuery(params));

  return {
    shops: data,
    meta: meta ?? {
      count: data.length,
      page: params.page ?? 1,
      page_size: params.pageSize ?? data.length,
    },
  };
}

export async function createShop(input: CreateShopInput): Promise<ApiShop> {
  const payload: Record<string, string> = {
    name: input.name.trim(),
  };

  const phone = input.phone?.trim();
  if (phone) {
    payload.phone = phone;
  }

  const address = input.address?.trim();
  if (address) {
    payload.address = address;
  }

  const note = input.note?.trim();
  if (note) {
    payload.note = note;
  }

  const { data } = await api<ApiShop>("/shops/", {
    method: "POST",
    json: payload,
  });

  return data;
}

export async function deleteShop(shopId: number): Promise<ApiShop> {
  const { data } = await api<ApiShop>(`/shops/${shopId}/`, {
    method: "DELETE",
  });

  return data;
}

export async function restoreShop(shopId: number): Promise<ApiShop> {
  const { data } = await api<ApiShop>(`/shops/${shopId}/`, {
    method: "PATCH",
    json: { is_active: true },
  });

  return data;
}

export async function countShops(
  params: Omit<ListShopsParams, "page" | "pageSize"> = {},
): Promise<number> {
  const { meta } = await listShops({
    ...params,
    page: 1,
    pageSize: 1,
  });

  return meta.count;
}

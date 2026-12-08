import { api } from "@/lib/api";
import type { ApiListMeta, ApiProduct } from "@/lib/types";

export type ListProductsParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean | null;
};

export type ListProductsResult = {
  products: ApiProduct[];
  meta: ApiListMeta;
};

export type CreateProductInput = {
  name: string;
  sku: string;
  price: string;
  description?: string;
  is_active?: boolean;
};

export type UpdateProductInput = {
  name?: string;
  sku?: string;
  price?: string;
  description?: string;
  is_active?: boolean;
};

function buildProductsQuery(params: ListProductsParams): string {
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
  return qs ? `/products/?${qs}` : "/products/";
}

export async function listProducts(
  params: ListProductsParams = {},
): Promise<ListProductsResult> {
  const { data, meta } = await api<ApiProduct[]>(buildProductsQuery(params));

  return {
    products: data,
    meta: meta ?? {
      count: data.length,
      page: params.page ?? 1,
      page_size: params.pageSize ?? data.length,
    },
  };
}

export async function createProduct(
  input: CreateProductInput,
): Promise<ApiProduct> {
  const payload: Record<string, string | boolean> = {
    name: input.name.trim(),
    sku: input.sku.trim(),
    price: input.price.trim(),
  };

  const description = input.description?.trim();
  if (description) {
    payload.description = description;
  }

  if (input.is_active != null) {
    payload.is_active = input.is_active;
  }

  const { data } = await api<ApiProduct>("/products/", {
    method: "POST",
    json: payload,
  });

  return data;
}

export async function updateProduct(
  id: number,
  input: UpdateProductInput,
): Promise<ApiProduct> {
  const payload: Record<string, string | boolean> = {};

  if (input.name != null) {
    payload.name = input.name.trim();
  }

  if (input.sku != null) {
    payload.sku = input.sku.trim();
  }

  if (input.price != null) {
    payload.price = input.price.trim();
  }

  if (input.description != null) {
    payload.description = input.description.trim();
  }

  if (input.is_active != null) {
    payload.is_active = input.is_active;
  }

  const { data } = await api<ApiProduct>(`/products/${id}/`, {
    method: "PATCH",
    json: payload,
  });

  return data;
}

export async function deleteProduct(id: number): Promise<ApiProduct> {
  const { data } = await api<ApiProduct>(`/products/${id}/`, {
    method: "DELETE",
  });

  return data;
}

export async function countProducts(
  params: Omit<ListProductsParams, "page" | "pageSize"> = {},
): Promise<number> {
  const { meta } = await listProducts({
    ...params,
    page: 1,
    pageSize: 1,
  });

  return meta.count;
}

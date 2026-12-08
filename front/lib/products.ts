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

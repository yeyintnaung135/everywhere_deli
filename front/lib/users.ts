import { api } from "@/lib/api";
import type { ApiListMeta, ApiUser, UserRole } from "@/lib/types";

export type ListUsersParams = {
  page?: number;
  pageSize?: number;
};

export type ListUsersResult = {
  users: ApiUser[];
  meta: ApiListMeta;
};

export type CreateUserInput = {
  username: string;
  password: string;
  role: UserRole;
  email?: string;
  first_name?: string;
  last_name?: string;
};

function buildUsersQuery(params: ListUsersParams): string {
  const query = new URLSearchParams();

  if (params.page != null) {
    query.set("page", String(params.page));
  }

  if (params.pageSize != null) {
    query.set("page_size", String(params.pageSize));
  }

  const qs = query.toString();
  return qs ? `/users/?${qs}` : "/users/";
}

export async function listUsers(
  params: ListUsersParams = {},
): Promise<ListUsersResult> {
  const { data, meta } = await api<ApiUser[]>(buildUsersQuery(params));

  return {
    users: data,
    meta: meta ?? {
      count: data.length,
      page: params.page ?? 1,
      page_size: params.pageSize ?? data.length,
    },
  };
}

export async function createUser(input: CreateUserInput): Promise<ApiUser> {
  const payload: Record<string, string> = {
    username: input.username.trim(),
    password: input.password,
    role: input.role,
  };

  const email = input.email?.trim();
  if (email) {
    payload.email = email;
  }

  const firstName = input.first_name?.trim();
  if (firstName) {
    payload.first_name = firstName;
  }

  const lastName = input.last_name?.trim();
  if (lastName) {
    payload.last_name = lastName;
  }

  const { data } = await api<ApiUser>("/users/", {
    method: "POST",
    json: payload,
  });

  return data;
}

export async function countUsers(
  params: Omit<ListUsersParams, "page" | "pageSize"> = {},
): Promise<number> {
  const { meta } = await listUsers({
    ...params,
    page: 1,
    pageSize: 1,
  });

  return meta.count;
}

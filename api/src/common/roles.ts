export const API_ROLES = ['admin', 'manager', 'staff', 'delivery_staff'] as const;

export type ApiRole = (typeof API_ROLES)[number];

export const CREATABLE_ROLES: Record<ApiRole, readonly ApiRole[]> = {
  admin: ['admin', 'manager', 'staff', 'delivery_staff'],
  manager: ['staff', 'delivery_staff'],
  staff: [],
  delivery_staff: [],
};

export const ROLE_FLAGS: Record<
  ApiRole,
  { isStaff: boolean; isSuperuser: boolean }
> = {
  admin: { isStaff: true, isSuperuser: true },
  manager: { isStaff: true, isSuperuser: false },
  staff: { isStaff: true, isSuperuser: false },
  delivery_staff: { isStaff: true, isSuperuser: false },
};

export function isApiRole(value: string | null | undefined): value is ApiRole {
  return API_ROLES.includes(value as ApiRole);
}

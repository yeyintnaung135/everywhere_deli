import type { ApiRole } from '../common/roles.js';

export type AuthUser = {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  isStaff: boolean;
  isSuperuser: boolean;
  role: string;
};

export type TokenPair = {
  access: string;
  refresh: string;
};

export type AccessTokenPayload = {
  token_type: 'access';
  user_id: number;
  jti: string;
};

export type RefreshTokenPayload = {
  token_type: 'refresh';
  user_id: number;
  jti: string;
};

export function isApiRoleUser(user: AuthUser): user is AuthUser & { role: ApiRole } {
  return (
    user.role === 'admin' ||
    user.role === 'manager' ||
    user.role === 'staff' ||
    user.role === 'delivery_staff'
  );
}

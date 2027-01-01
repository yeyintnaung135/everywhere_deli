import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { API_ROLES, type ApiRole } from '../common/roles.js';
import type { AuthUser } from './auth.types.js';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException(
        'Authentication credentials were not provided.',
      );
    }

    const required =
      this.reflector.getAllAndOverride<ApiRole[]>(ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [...API_ROLES];

    if (!user.isActive || !required.includes(user.role as ApiRole)) {
      throw new ForbiddenException(forbiddenMessage(required));
    }

    return true;
  }
}

function forbiddenMessage(required: readonly ApiRole[]): string {
  if (required.length === 1 && required[0] === 'admin') {
    return 'Admin access is required.';
  }
  if (
    required.length === 2 &&
    required.includes('admin') &&
    required.includes('manager')
  ) {
    return 'You do not have permission to create users.';
  }
  if (
    required.length === 3 &&
    required.includes('admin') &&
    required.includes('manager') &&
    required.includes('staff')
  ) {
    return 'Admin, manager, or staff access is required to change customers or products.';
  }
  if (
    required.length === API_ROLES.length &&
    API_ROLES.every((role) => required.includes(role))
  ) {
    return 'Admin, manager, staff, or delivery staff access is required.';
  }
  return 'You do not have permission to perform this action.';
}

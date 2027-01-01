import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConflictError } from '../common/errors.js';
import { paginatedResult, resolvePagination } from '../common/pagination.js';
import { cleanPlainText } from '../common/plain-text.js';
import {
  CREATABLE_ROLES,
  ROLE_FLAGS,
  isApiRole,
} from '../common/roles.js';
import { hashPassword } from '../auth/password.js';
import { validatePassword } from '../auth/password-validation.js';
import type { AuthUser } from '../auth/auth.types.js';
import type { UserCreateDto, UserListQueryDto } from '../auth/dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

const API_ROLE_NAMES = ['admin', 'manager', 'staff', 'delivery_staff'];

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listRoles() {
    const roles = await this.prisma.role.findMany({
      where: { name: { in: API_ROLE_NAMES } },
      orderBy: { id: 'asc' },
    });
    return roles.map((role) => ({
      id: Number(role.id),
      name: role.name,
      description: role.description,
    }));
  }

  async listUsers(actor: AuthUser, query: UserListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const where = usersWhereForActor(actor);
    const [count, users] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        include: { role: true },
        orderBy: { id: 'asc' },
        skip,
        take: pageSize,
      }),
    ]);

    return paginatedResult(
      users.map((user) => serializeUser(user)),
      count,
      page,
      pageSize,
    );
  }

  async createUser(actor: AuthUser, body: UserCreateDto) {
    const actorRole = isApiRole(actor.role) ? actor.role : null;
    const allowed = actorRole ? CREATABLE_ROLES[actorRole] : [];
    if (!allowed.includes(body.role)) {
      throw new ForbiddenException('You cannot create a user with that role.');
    }

    const username = body.username.trim();
    const existing = await this.prisma.user.findUnique({ where: { username } });
    if (existing) {
      throw new ConflictError('A user with that username already exists.');
    }

    const role = await this.prisma.role.findUnique({
      where: { name: body.role },
    });
    if (!role) {
      throw new BadRequestException({
        message: 'Validation failed.',
        errors: { role: [`Role '${body.role}' is not configured.`] },
      });
    }

    const firstName = cleanPlainText(body.first_name ?? '', {
      field: 'first_name',
      maxLength: 150,
    });
    const lastName = cleanPlainText(body.last_name ?? '', {
      field: 'last_name',
      maxLength: 150,
    });
    const email = (body.email ?? '').trim();
    const passwordErrors = validatePassword(body.password, {
      username,
      email,
      firstName,
      lastName,
    });
    if (passwordErrors.length > 0) {
      throw new BadRequestException({
        message: 'Validation failed.',
        errors: { password: passwordErrors },
      });
    }

    const flags = ROLE_FLAGS[body.role];
    const user = await this.prisma.user.create({
      data: {
        username,
        password: await hashPassword(body.password),
        email,
        firstName,
        lastName,
        isActive: true,
        isStaff: flags.isStaff,
        isSuperuser: flags.isSuperuser,
        dateJoined: new Date(),
        roleId: role.id,
      },
      include: { role: true },
    });

    return serializeUser(user);
  }
}

function usersWhereForActor(actor: AuthUser) {
  if (actor.role === 'admin') {
    return {};
  }
  if (actor.role === 'manager') {
    return { role: { name: { in: ['staff', 'delivery_staff'] } } };
  }
  return { id: -1 };
}

function serializeUser(user: {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  isStaff: boolean;
  isSuperuser: boolean;
  role: { name: string };
}) {
  return {
    id: user.id,
    username: user.username,
    email: user.email || '',
    first_name: user.firstName,
    last_name: user.lastName,
    is_active: user.isActive,
    is_staff: user.isStaff,
    is_superuser: user.isSuperuser,
    role: user.role.name,
  };
}

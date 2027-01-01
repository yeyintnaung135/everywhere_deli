import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomUUID } from 'node:crypto';
import { envInt } from '../config/env.js';
import { isApiRole } from '../common/roles.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  AccessTokenPayload,
  AuthUser,
  RefreshTokenPayload,
  TokenPair,
} from './auth.types.js';
import { hashPassword, needsRehash, verifyPassword } from './password.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(username: string, password: string): Promise<TokenPair> {
    const user = await this.prisma.user.findUnique({
      where: { username },
      include: { role: true },
    });

    const passwordOk =
      user != null && (await verifyPassword(password, user.password));
    if (!user || !passwordOk) {
      throw new UnauthorizedException('Invalid username or password.');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('This account is inactive.');
    }
    if (!isApiRole(user.role.name)) {
      throw new ForbiddenException(
        'Admin, manager, staff, or delivery staff access is required.',
      );
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        lastLogin: new Date(),
        ...(needsRehash(user.password)
          ? { password: await hashPassword(password) }
          : {}),
      },
    });

    const pair = await this.issueTokenPair(user.id);
    return { access: pair.access, refresh: pair.refresh };
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const payload = await this.readRefreshPayload(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { jti: payload.jti },
    });
    const tokenHash = hashToken(refreshToken);

    if (
      !stored ||
      stored.tokenHash !== tokenHash ||
      stored.revokedAt ||
      stored.expiresAt.getTime() <= Date.now() ||
      stored.userId !== payload.user_id
    ) {
      throw invalidRefresh();
    }

    const user = await this.prisma.user.findUnique({
      where: { id: stored.userId },
      include: { role: true },
    });
    if (!user || !user.isActive || !isApiRole(user.role.name)) {
      throw invalidRefresh();
    }

    return this.prisma.$transaction(async (tx) => {
      const pair = await this.issueTokenPair(user.id, tx);
      const replacement = await tx.refreshToken.findUnique({
        where: { jti: pair.refreshJti },
      });
      await tx.refreshToken.update({
        where: { id: stored.id },
        data: {
          revokedAt: new Date(),
          replacedById: replacement?.id,
        },
      });
      return { access: pair.access, refresh: pair.refresh };
    });
  }

  async logout(user: AuthUser, refreshToken: string): Promise<void> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.readRefreshPayload(refreshToken);
    } catch {
      throw new UnauthorizedException({
        message: 'Refresh token is invalid or already blacklisted.',
        errors: {
          refresh: ['Refresh token is invalid or already blacklisted.'],
        },
      });
    }

    if (payload.user_id !== user.id) {
      throw new ForbiddenException({
        message: 'Refresh token does not belong to the authenticated user.',
        errors: {
          refresh: ['Refresh token does not belong to the authenticated user.'],
        },
      });
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { jti: payload.jti },
    });
    if (
      !stored ||
      stored.tokenHash !== hashToken(refreshToken) ||
      stored.revokedAt
    ) {
      throw new UnauthorizedException({
        message: 'Refresh token is invalid or already blacklisted.',
        errors: {
          refresh: ['Refresh token is invalid or already blacklisted.'],
        },
      });
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
  }

  me(user: AuthUser) {
    return {
      id: user.id,
      username: user.username,
      email: user.email || '',
      first_name: user.firstName,
      last_name: user.lastName,
      is_staff: user.isStaff,
      is_superuser: user.isSuperuser,
      role: user.role,
    };
  }

  private async readRefreshPayload(
    refreshToken: string,
  ): Promise<RefreshTokenPayload> {
    try {
      const payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken);
      if (payload.token_type !== 'refresh' || !payload.user_id || !payload.jti) {
        throw invalidRefresh();
      }
      return payload;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw invalidRefresh();
    }
  }

  private async issueTokenPair(
    userId: number,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<TokenPair & { refreshJti: string }> {
    const accessJti = randomUUID();
    const refreshJti = randomUUID();
    const accessMinutes = envInt('JWT_ACCESS_TOKEN_MINUTES', 15);
    const refreshDays = envInt('JWT_REFRESH_TOKEN_DAYS', 7);

    const access = await this.jwt.signAsync(
      {
        token_type: 'access',
        user_id: userId,
        jti: accessJti,
      } satisfies AccessTokenPayload,
      { expiresIn: `${accessMinutes}m` },
    );
    const refresh = await this.jwt.signAsync(
      {
        token_type: 'refresh',
        user_id: userId,
        jti: refreshJti,
      } satisfies RefreshTokenPayload,
      { expiresIn: `${refreshDays}d` },
    );

    const expiresAt = new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000);
    await db.refreshToken.create({
      data: {
        userId,
        jti: refreshJti,
        tokenHash: hashToken(refresh),
        expiresAt,
      },
    });

    return { access, refresh, refreshJti };
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function invalidRefresh(): UnauthorizedException {
  return new UnauthorizedException({
    message: 'Refresh token is invalid or expired.',
    errors: { refresh: ['Refresh token is invalid or expired.'] },
  });
}

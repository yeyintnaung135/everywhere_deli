import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { hashDjangoPbkdf2, hashPassword } from './../src/auth/password.js';
import { configureApp } from './../src/configure-app.js';
import { loadEnvFiles } from './../src/config/database-url.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { seedDefaultRoles } from './../prisma/seed.js';

const PASSWORD = 'StrongPass123!';
const PREFIX = 'nestauth_';

describe('Auth and users (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    loadEnvFiles();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app as NestExpressApplication);
    await app.init();
    prisma = app.get(PrismaService);
    await seedDefaultRoles(prisma);
    await cleanupUsers(prisma);
    await createFixtureUsers(prisma);
  });

  afterAll(async () => {
    await cleanupUsers(prisma);
    await app.close();
  });

  async function login(username: string, password = PASSWORD) {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login/')
      .send({ username, password });
  }

  async function authHeader(username: string) {
    const response = await login(username);
    return `Bearer ${response.body.data.access as string}`;
  }

  it('logs in API roles and returns a token envelope', async () => {
    for (const username of [
      `${PREFIX}admin`,
      `${PREFIX}staff`,
      `${PREFIX}delivery`,
    ]) {
      const response = await login(username);
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.access).toEqual(expect.any(String));
      expect(response.body.data.refresh).toEqual(expect.any(String));
      expect(JSON.stringify(response.body)).not.toContain(PASSWORD);
    }
  });

  it('verifies an existing Django password hash and rehashes it on login', async () => {
    const before = await prisma.user.findUniqueOrThrow({
      where: { username: `${PREFIX}django` },
    });
    expect(before.password.startsWith('pbkdf2_sha256$')).toBe(true);

    const response = await login(`${PREFIX}django`);
    expect(response.status).toBe(200);

    const after = await prisma.user.findUniqueOrThrow({
      where: { username: `${PREFIX}django` },
    });
    expect(after.password.startsWith('$argon2')).toBe(true);

    const second = await login(`${PREFIX}django`);
    expect(second.status).toBe(200);
  });

  it('rejects invalid credentials and inactive users', async () => {
    const invalid = await login(`${PREFIX}admin`, 'wrong-password');
    expect(invalid.status).toBe(401);
    expect(invalid.body.success).toBe(false);
    expect(invalid.body.errors).toBeDefined();

    await prisma.user.update({
      where: { username: `${PREFIX}staff` },
      data: { isActive: false },
    });
    const inactive = await login(`${PREFIX}staff`);
    expect(inactive.status).toBe(401);
    await prisma.user.update({
      where: { username: `${PREFIX}staff` },
      data: { isActive: true },
    });
  });

  it('rejects non-API roles with 403', async () => {
    const response = await login(`${PREFIX}legacy`);
    expect(response.status).toBe(403);
    expect(response.body.message).toBe(
      'Admin, manager, staff, or delivery staff access is required.',
    );
  });

  it('rotates refresh tokens and rejects the previous refresh token', async () => {
    const loginResponse = await login(`${PREFIX}staff`);
    const oldRefresh = loginResponse.body.data.refresh as string;

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh/')
      .send({ refresh: oldRefresh })
      .expect(200);

    expect(refreshed.body.data.refresh).not.toBe(oldRefresh);
    expect(refreshed.body.data.access).toEqual(expect.any(String));

    const reused = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh/')
      .send({ refresh: oldRefresh });
    expect(reused.status).toBe(401);
    expect(reused.body.success).toBe(false);
  });

  it('blacklists the refresh token on logout', async () => {
    const loginResponse = await login(`${PREFIX}admin`);
    const access = loginResponse.body.data.access as string;
    const refresh = loginResponse.body.data.refresh as string;

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout/')
      .set('Authorization', `Bearer ${access}`)
      .send({ refresh })
      .expect(200);

    const reused = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh/')
      .send({ refresh });
    expect(reused.status).toBe(401);
  });

  it('requires authentication for logout and me', async () => {
    const loginResponse = await login(`${PREFIX}staff`);
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout/')
      .send({ refresh: loginResponse.body.data.refresh })
      .expect(401);

    const me = await request(app.getHttpServer()).get('/api/v1/auth/me/');
    expect(me.status).toBe(401);
    expect(me.body.success).toBe(false);
  });

  it('returns the current user role from /auth/me/', async () => {
    for (const [username, role] of [
      [`${PREFIX}admin`, 'admin'],
      [`${PREFIX}manager`, 'manager'],
      [`${PREFIX}staff`, 'staff'],
    ] as const) {
      const response = await request(app.getHttpServer())
        .get('/api/v1/auth/me/')
        .set('Authorization', await authHeader(username))
        .expect(200);
      expect(response.body.data.role).toBe(role);
    }
  });

  it('lists API roles for staff users', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/roles/')
      .set('Authorization', await authHeader(`${PREFIX}staff`))
      .expect(200);

    const names = new Set(
      (response.body.data as Array<{ name: string }>).map((item) => item.name),
    );
    expect(names).toEqual(new Set(['admin', 'manager', 'staff', 'delivery_staff']));
  });

  it('lets admins create users across the role hierarchy', async () => {
    const authorization = await authHeader(`${PREFIX}admin`);

    const manager = await request(app.getHttpServer())
      .post('/api/v1/users/')
      .set('Authorization', authorization)
      .send({
        username: `${PREFIX}new_manager`,
        password: PASSWORD,
        role: 'manager',
        email: `${PREFIX}new_manager@example.com`,
      });
    expect(manager.status).toBe(201);
    expect(manager.body.data.role).toBe('manager');

    const staff = await request(app.getHttpServer())
      .post('/api/v1/users/')
      .set('Authorization', authorization)
      .send({
        username: `${PREFIX}new_staff`,
        password: PASSWORD,
        role: 'staff',
      });
    const delivery = await request(app.getHttpServer())
      .post('/api/v1/users/')
      .set('Authorization', authorization)
      .send({
        username: `${PREFIX}new_delivery`,
        password: PASSWORD,
        role: 'delivery_staff',
      });
    const admin = await request(app.getHttpServer())
      .post('/api/v1/users/')
      .set('Authorization', authorization)
      .send({
        username: `${PREFIX}new_admin`,
        password: PASSWORD,
        role: 'admin',
      });

    expect(staff.status).toBe(201);
    expect(delivery.status).toBe(201);
    expect(admin.status).toBe(201);
    expect(admin.body.data.is_superuser).toBe(true);
  });

  it('lets managers create staff but not managers or admins', async () => {
    const authorization = await authHeader(`${PREFIX}manager`);

    const staff = await request(app.getHttpServer())
      .post('/api/v1/users/')
      .set('Authorization', authorization)
      .send({
        username: `${PREFIX}managed_staff`,
        password: PASSWORD,
        role: 'staff',
      });
    expect(staff.status).toBe(201);

    const manager = await request(app.getHttpServer())
      .post('/api/v1/users/')
      .set('Authorization', authorization)
      .send({
        username: `${PREFIX}other_manager`,
        password: PASSWORD,
        role: 'manager',
      });
    expect(manager.status).toBe(403);

    const admin = await request(app.getHttpServer())
      .post('/api/v1/users/')
      .set('Authorization', authorization)
      .send({
        username: `${PREFIX}blocked_admin`,
        password: PASSWORD,
        role: 'admin',
      });
    expect(admin.status).toBe(403);
  });

  it('prevents staff and delivery staff from creating users', async () => {
    for (const username of [`${PREFIX}staff`, `${PREFIX}delivery`]) {
      const response = await request(app.getHttpServer())
        .post('/api/v1/users/')
        .set('Authorization', await authHeader(username))
        .send({
          username: `${PREFIX}blocked_${username}`,
          password: PASSWORD,
          role: 'staff',
        });
      expect(response.status).toBe(403);
    }
  });

  it('scopes the user list by actor role and paginates results', async () => {
    const adminList = await request(app.getHttpServer())
      .get('/api/v1/users/')
      .set('Authorization', await authHeader(`${PREFIX}admin`))
      .expect(200);
    const adminNames = (adminList.body.data as Array<{ username: string }>).map(
      (item) => item.username,
    );
    expect(adminNames).toEqual(
      expect.arrayContaining([
        `${PREFIX}admin`,
        `${PREFIX}manager`,
        `${PREFIX}staff`,
        `${PREFIX}delivery`,
      ]),
    );
    expect(adminList.body.meta).toMatchObject({
      page: 1,
      page_size: 20,
    });

    const managerList = await request(app.getHttpServer())
      .get('/api/v1/users/')
      .set('Authorization', await authHeader(`${PREFIX}manager`))
      .expect(200);
    const managerNames = (
      managerList.body.data as Array<{ username: string }>
    ).map((item) => item.username);
    expect(managerNames).toEqual(
      expect.arrayContaining([`${PREFIX}staff`, `${PREFIX}delivery`]),
    );
    expect(managerNames).not.toContain(`${PREFIX}admin`);
    expect(managerNames).not.toContain(`${PREFIX}manager`);

    const staffList = await request(app.getHttpServer())
      .get('/api/v1/users/')
      .set('Authorization', await authHeader(`${PREFIX}staff`))
      .expect(200);
    expect(staffList.body.data).toEqual([]);
  });
});

async function createFixtureUsers(prisma: PrismaService): Promise<void> {
  const roles = Object.fromEntries(
    (await prisma.role.findMany()).map((role) => [role.name, role.id]),
  );
  const nestHash = await hashPassword(PASSWORD);
  const djangoHash = await hashDjangoPbkdf2(PASSWORD, 12_000);
  const now = new Date();

  const fixtures = [
    { username: `${PREFIX}admin`, role: 'admin', password: nestHash, superuser: true },
    { username: `${PREFIX}manager`, role: 'manager', password: nestHash, superuser: false },
    { username: `${PREFIX}staff`, role: 'staff', password: nestHash, superuser: false },
    { username: `${PREFIX}delivery`, role: 'delivery_staff', password: nestHash, superuser: false },
    { username: `${PREFIX}django`, role: 'staff', password: djangoHash, superuser: false },
    { username: `${PREFIX}legacy`, role: 'superuser', password: nestHash, superuser: true },
  ];

  for (const fixture of fixtures) {
    await prisma.user.create({
      data: {
        username: fixture.username,
        password: fixture.password,
        email: `${fixture.username}@example.com`,
        firstName: 'Nest',
        lastName: 'Auth',
        isStaff: true,
        isSuperuser: fixture.superuser,
        isActive: true,
        dateJoined: now,
        roleId: roles[fixture.role],
      },
    });
  }
}

async function cleanupUsers(prisma: PrismaService): Promise<void> {
  const users = await prisma.user.findMany({
    where: { username: { startsWith: PREFIX } },
    select: { id: true },
  });
  const ids = users.map((user) => user.id);
  if (ids.length === 0) {
    return;
  }
  await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

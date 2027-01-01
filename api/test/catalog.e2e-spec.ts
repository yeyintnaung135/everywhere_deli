import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { hashPassword } from './../src/auth/password.js';
import { configureApp } from './../src/configure-app.js';
import { loadEnvFiles } from './../src/config/database-url.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { seedDefaultRoles } from './../prisma/seed.js';

const PASSWORD = 'StrongPass123!';
const PREFIX = 'nestcat_';
const PHONE_PREFIX = '09991991';

describe('Catalog (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let customerId: number;
  let shopId: number;
  let productId: number;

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
    await cleanupCatalog(prisma);
    await cleanupUsers(prisma);
    await createFixtureUsers(prisma);
    await createFixtureCatalog(prisma);
  });

  afterAll(async () => {
    await cleanupCatalog(prisma);
    await cleanupUsers(prisma);
    await app.close();
  });

  async function login(username: string) {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login/')
      .send({ username, password: PASSWORD });
  }

  async function authHeader(username: string) {
    const response = await login(username);
    return `Bearer ${response.body.data.access as string}`;
  }

  it('requires authentication for catalog lists', async () => {
    for (const path of ['/api/v1/customers/', '/api/v1/shops/', '/api/v1/products/']) {
      const response = await request(app.getHttpServer()).get(path);
      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    }
  });

  it('lets staff create and retrieve a customer with default locations', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/customers/')
      .set('Authorization', authorization)
      .send({
        name: 'Su Su Catalog',
        phone: `${PHONE_PREFIX}00001`,
        address: 'Kamayut',
      });
    expect(created.status).toBe(201);
    expect(created.body.success).toBe(true);
    expect(created.body.data.city).toBe('Yangon');
    expect(created.body.data.township).toBe('Yangon');

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/customers/${created.body.data.id}/`)
      .set('Authorization', authorization)
      .expect(200);
    expect(detail.body.data.name).toBe('Su Su Catalog');
  });

  it('validates customer city and township against known lists', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/customers/')
      .set('Authorization', authorization)
      .send({
        name: 'Mya Mya Catalog',
        phone: `${PHONE_PREFIX}00002`,
        city: 'Mandalay',
        township: 'Chanayethazan',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.city).toBe('Mandalay');
    expect(created.body.data.township).toBe('Chanayethazan');

    const blank = await request(app.getHttpServer())
      .post('/api/v1/customers/')
      .set('Authorization', authorization)
      .send({
        name: 'Blank Place Catalog',
        phone: `${PHONE_PREFIX}00003`,
        city: '',
        township: '',
      });
    expect(blank.status).toBe(201);
    expect(blank.body.data.city).toBe('Yangon');
    expect(blank.body.data.township).toBe('Yangon');

    const unknownCity = await request(app.getHttpServer())
      .post('/api/v1/customers/')
      .set('Authorization', authorization)
      .send({
        name: 'Bad City',
        phone: `${PHONE_PREFIX}00004`,
        city: 'NotACity',
        township: 'Yangon',
      });
    expect(unknownCity.status).toBe(400);
    expect(unknownCity.body.errors.city).toBeDefined();

    const mismatched = await request(app.getHttpServer())
      .post('/api/v1/customers/')
      .set('Authorization', authorization)
      .send({
        name: 'Bad Township',
        phone: `${PHONE_PREFIX}00005`,
        city: 'Mandalay',
        township: 'Sanchaung',
      });
    expect(mismatched.status).toBe(400);
    expect(mismatched.body.errors.township).toBeDefined();

    const xss = await request(app.getHttpServer())
      .post('/api/v1/customers/')
      .set('Authorization', authorization)
      .send({
        name: 'Script City',
        phone: `${PHONE_PREFIX}00006`,
        city: '<script>alert(1)</script>',
        township: 'Yangon',
      });
    expect(xss.status).toBe(400);
    expect(xss.body.errors.city).toBeDefined();
  });

  it('creates, patches, and searches a customer secondary phone', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/customers/')
      .set('Authorization', authorization)
      .send({
        name: 'Receiver Two Catalog',
        phone: `${PHONE_PREFIX}00007`,
        phone2: `${PHONE_PREFIX}00008`,
        address: 'Tamwe',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.phone2).toBe(`${PHONE_PREFIX}00008`);

    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/customers/${created.body.data.id}/`)
      .set('Authorization', authorization)
      .send({ phone2: `${PHONE_PREFIX}00009` })
      .expect(200);
    expect(patched.body.data.phone2).toBe(`${PHONE_PREFIX}00009`);

    const search = await request(app.getHttpServer())
      .get('/api/v1/customers/')
      .query({ search: `${PHONE_PREFIX}00009` })
      .set('Authorization', authorization)
      .expect(200);
    const names = (search.body.data as Array<{ name: string }>).map(
      (item) => item.name,
    );
    expect(names).toContain('Receiver Two Catalog');
  });

  it('lets delivery staff read catalog records but not write them', async () => {
    const authorization = await authHeader(`${PREFIX}delivery`);
    await request(app.getHttpServer())
      .get('/api/v1/customers/')
      .set('Authorization', authorization)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/shops/')
      .set('Authorization', authorization)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/products/')
      .set('Authorization', authorization)
      .expect(200);

    const customer = await request(app.getHttpServer())
      .post('/api/v1/customers/')
      .set('Authorization', authorization)
      .send({ name: 'Blocked', phone: `${PHONE_PREFIX}00010` });
    const shop = await request(app.getHttpServer())
      .post('/api/v1/shops/')
      .set('Authorization', authorization)
      .send({ name: 'Blocked Shop' });
    const product = await request(app.getHttpServer())
      .post('/api/v1/products/')
      .set('Authorization', authorization)
      .send({ name: 'Blocked', sku: 'NESTCAT-BLOCK', price: '1000.00' });
    expect(customer.status).toBe(403);
    expect(shop.status).toBe(403);
    expect(product.status).toBe(403);
  });

  it('searches, filters, and paginates customers', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const search = await request(app.getHttpServer())
      .get('/api/v1/customers/')
      .query({ search: 'Aung Catalog' })
      .set('Authorization', authorization)
      .expect(200);
    const names = (search.body.data as Array<{ name: string }>).map(
      (item) => item.name,
    );
    expect(names).toContain('Aung Catalog');

    const inactive = await request(app.getHttpServer())
      .get('/api/v1/customers/')
      .query({ is_active: 'false', search: 'Inactive Catalog' })
      .set('Authorization', authorization)
      .expect(200);
    expect(
      (inactive.body.data as Array<{ is_active: boolean }>).every(
        (item) => item.is_active === false,
      ),
    ).toBe(true);

    const paged = await request(app.getHttpServer())
      .get('/api/v1/customers/')
      .query({ page_size: 1 })
      .set('Authorization', authorization)
      .expect(200);
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta.page_size).toBe(1);
  });

  it('updates, deactivates, and deletes an unused customer', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/customers/${customerId}/`)
      .set('Authorization', authorization)
      .send({ note: 'VIP', is_active: false })
      .expect(200);
    expect(patched.body.data.note).toBe('VIP');
    expect(patched.body.data.is_active).toBe(false);

    const unused = await prisma.customer.create({
      data: {
        name: 'Unused Catalog',
        phone: `${PHONE_PREFIX}00011`,
        phone2: '',
        address: '',
        city: 'Yangon',
        township: 'Yangon',
        note: '',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    const deleted = await request(app.getHttpServer())
      .delete(`/api/v1/customers/${Number(unused.id)}/`)
      .set('Authorization', authorization)
      .expect(200);
    expect(deleted.body.data.id).toBe(Number(unused.id));
    await expect(
      prisma.customer.findUnique({ where: { id: unused.id } }),
    ).resolves.toBeNull();
  });

  it('returns 409 when deleting a customer that still has orders', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const customer = await prisma.customer.create({
      data: {
        name: 'Ordered Catalog',
        phone: `${PHONE_PREFIX}00012`,
        phone2: '',
        address: '',
        city: 'Yangon',
        township: 'Yangon',
        note: '',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    await createFixtureOrder(prisma, {
      orderNumber: 'ED-NESTCAT-0001',
      customerId: customer.id,
    });

    const response = await request(app.getHttpServer())
      .delete(`/api/v1/customers/${Number(customer.id)}/`)
      .set('Authorization', authorization);
    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
    await expect(
      prisma.customer.findUnique({ where: { id: customer.id } }),
    ).resolves.not.toBeNull();
  });

  it('returns a 404 envelope for a missing customer', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/customers/999999991/')
      .set('Authorization', await authHeader(`${PREFIX}staff`));
    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.data).toEqual({});
    expect(response.body.errors).toBeDefined();
    expect(response.body.message).toBeDefined();
  });

  it('lets staff create shops, including Myanmar text and blank phones', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/shops/')
      .set('Authorization', authorization)
      .send({
        name: 'Junior Catalog',
        phone: `${PHONE_PREFIX}00013`,
        address: 'Kamayut',
      });
    expect(created.status).toBe(201);
    const detail = await request(app.getHttpServer())
      .get(`/api/v1/shops/${created.body.data.id}/`)
      .set('Authorization', authorization)
      .expect(200);
    expect(detail.body.data.name).toBe('Junior Catalog');

    const noPhone = await request(app.getHttpServer())
      .post('/api/v1/shops/')
      .set('Authorization', authorization)
      .send({ name: 'NuAura Catalog' });
    expect(noPhone.status).toBe(201);
    expect(noPhone.body.data.phone).toBe('');

    const myanmar = await request(app.getHttpServer())
      .post('/api/v1/shops/')
      .set('Authorization', authorization)
      .send({
        name: 'ရန်ကုန်ဆိုင်',
        phone: `${PHONE_PREFIX}00014`,
        address: 'ဗဟန်းမြို့နယ်',
        note: 'မှတ်ချက် စမ်းသပ်',
      });
    expect(myanmar.status).toBe(201);
    expect(myanmar.body.data.name).toBe('ရန်ကုန်ဆိုင်');
    expect(myanmar.body.data.address).toBe('ဗဟန်းမြို့နယ်');
    expect(myanmar.body.data.note).toBe('မှတ်ချက် စမ်းသပ်');
  });

  it('searches shops and soft-deletes them even when orders exist', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const search = await request(app.getHttpServer())
      .get('/api/v1/shops/')
      .query({ search: 'Ezee Catalog' })
      .set('Authorization', authorization)
      .expect(200);
    const names = (search.body.data as Array<{ name: string }>).map(
      (item) => item.name,
    );
    expect(names).toContain('Ezee Catalog');

    const inactive = await request(app.getHttpServer())
      .get('/api/v1/shops/')
      .query({ is_active: 'false', search: 'Inactive Shop Catalog' })
      .set('Authorization', authorization)
      .expect(200);
    expect(
      (inactive.body.data as Array<{ is_active: boolean }>).every(
        (item) => item.is_active === false,
      ),
    ).toBe(true);

    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/shops/${shopId}/`)
      .set('Authorization', authorization)
      .send({ note: 'Partner OS', is_active: false })
      .expect(200);
    expect(patched.body.data.note).toBe('Partner OS');
    expect(patched.body.data.is_active).toBe(false);

    await prisma.shop.update({
      where: { id: shopId },
      data: { isActive: true, updatedAt: new Date() },
    });

    const customer = await prisma.customer.create({
      data: {
        name: 'Shop Receiver Catalog',
        phone: `${PHONE_PREFIX}00015`,
        phone2: '',
        address: '',
        city: 'Yangon',
        township: 'Yangon',
        note: '',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    await createFixtureOrder(prisma, {
      orderNumber: 'ED-NESTCAT-0002',
      customerId: customer.id,
      shopId: BigInt(shopId),
    });

    const deleted = await request(app.getHttpServer())
      .delete(`/api/v1/shops/${shopId}/`)
      .set('Authorization', authorization)
      .expect(200);
    expect(deleted.body.data.is_active).toBe(false);
    const stored = await prisma.shop.findUniqueOrThrow({
      where: { id: shopId },
    });
    expect(stored.isActive).toBe(false);
  });

  it('returns a 404 envelope for a missing shop', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/shops/999999992/')
      .set('Authorization', await authHeader(`${PREFIX}staff`));
    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.data).toEqual({});
  });

  it('lets staff create products and rejects duplicate SKUs and zero prices', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/products/')
      .set('Authorization', authorization)
      .send({ name: 'Pepsi Catalog', sku: 'NESTCAT-002', price: '1500.00' });
    expect(created.status).toBe(201);
    const detail = await request(app.getHttpServer())
      .get(`/api/v1/products/${created.body.data.id}/`)
      .set('Authorization', authorization)
      .expect(200);
    expect(detail.body.data.sku).toBe('NESTCAT-002');
    expect(detail.body.data.price).toBe('1500.00');

    const duplicate = await request(app.getHttpServer())
      .post('/api/v1/products/')
      .set('Authorization', authorization)
      .send({ name: 'Copy', sku: 'NESTCAT-001', price: '1500.00' });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.errors.sku).toBeDefined();

    const free = await request(app.getHttpServer())
      .post('/api/v1/products/')
      .set('Authorization', authorization)
      .send({ name: 'Free Item', sku: 'NESTCAT-FREE', price: '0' });
    expect(free.status).toBe(400);
    expect(free.body.errors.price).toBeDefined();
  });

  it('searches, updates, and protects products referenced by order items', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const search = await request(app.getHttpServer())
      .get('/api/v1/products/')
      .query({ search: 'Coca Catalog' })
      .set('Authorization', authorization)
      .expect(200);
    const skus = (search.body.data as Array<{ sku: string }>).map(
      (item) => item.sku,
    );
    expect(skus).toContain('NESTCAT-001');

    const inactive = await request(app.getHttpServer())
      .get('/api/v1/products/')
      .query({ is_active: 'false', search: 'Hidden Catalog' })
      .set('Authorization', authorization)
      .expect(200);
    expect(
      (inactive.body.data as Array<{ is_active: boolean }>).every(
        (item) => item.is_active === false,
      ),
    ).toBe(true);

    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/products/${productId}/`)
      .set('Authorization', authorization)
      .send({ price: '1800.00', is_active: false })
      .expect(200);
    expect(patched.body.data.price).toBe('1800.00');
    expect(patched.body.data.is_active).toBe(false);

    await prisma.product.update({
      where: { id: productId },
      data: { isActive: true, price: '1500.00', updatedAt: new Date() },
    });

    const customer = await prisma.customer.create({
      data: {
        name: 'Product Receiver Catalog',
        phone: `${PHONE_PREFIX}00016`,
        phone2: '',
        address: '',
        city: 'Yangon',
        township: 'Yangon',
        note: '',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    const order = await createFixtureOrder(prisma, {
      orderNumber: 'ED-NESTCAT-0003',
      customerId: customer.id,
    });
    await prisma.orderItem.create({
      data: {
        orderId: order.id,
        productId: BigInt(productId),
        productName: 'Coca Catalog',
        quantity: '1.00',
        unitPrice: '1500.00',
        subtotal: '1500.00',
      },
    });

    const deleted = await request(app.getHttpServer())
      .delete(`/api/v1/products/${productId}/`)
      .set('Authorization', authorization);
    expect(deleted.status).toBe(409);
    await expect(
      prisma.product.findUnique({ where: { id: productId } }),
    ).resolves.not.toBeNull();
  });

  it('returns a 404 envelope for a missing product', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/products/999999993/')
      .set('Authorization', await authHeader(`${PREFIX}staff`));
    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.data).toEqual({});
    expect(response.body.message).toBeDefined();
  });

  async function createFixtureCatalog(client: PrismaService) {
    const now = new Date();
    const customer = await client.customer.create({
      data: {
        name: 'Aung Catalog',
        phone: `${PHONE_PREFIX}10001`,
        phone2: '',
        address: 'Sanchaung',
        city: 'Yangon',
        township: 'Yangon',
        note: '',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    customerId = Number(customer.id);
    await client.customer.create({
      data: {
        name: 'Inactive Catalog',
        phone: `${PHONE_PREFIX}10002`,
        phone2: '',
        address: '',
        city: 'Yangon',
        township: 'Yangon',
        note: '',
        isActive: false,
        createdAt: now,
        updatedAt: now,
      },
    });
    const shop = await client.shop.create({
      data: {
        name: 'Ezee Catalog',
        phone: `${PHONE_PREFIX}10003`,
        address: 'Sanchaung',
        note: '',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    shopId = Number(shop.id);
    await client.shop.create({
      data: {
        name: 'Inactive Shop Catalog',
        phone: `${PHONE_PREFIX}10004`,
        address: '',
        note: '',
        isActive: false,
        createdAt: now,
        updatedAt: now,
      },
    });
    const product = await client.product.create({
      data: {
        name: 'Coca Catalog',
        sku: 'NESTCAT-001',
        description: '',
        price: '1500.00',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    productId = Number(product.id);
    await client.product.create({
      data: {
        name: 'Hidden Catalog',
        sku: 'NESTCAT-HIDDEN',
        description: '',
        price: '800.00',
        isActive: false,
        createdAt: now,
        updatedAt: now,
      },
    });
  }
});

async function createFixtureUsers(prisma: PrismaService): Promise<void> {
  const roles = Object.fromEntries(
    (await prisma.role.findMany()).map((role) => [role.name, role.id]),
  );
  const nestHash = await hashPassword(PASSWORD);
  const now = new Date();
  const fixtures = [
    { username: `${PREFIX}staff`, role: 'staff', superuser: false },
    { username: `${PREFIX}delivery`, role: 'delivery_staff', superuser: false },
  ];
  for (const fixture of fixtures) {
    await prisma.user.create({
      data: {
        username: fixture.username,
        password: nestHash,
        email: `${fixture.username}@example.com`,
        firstName: 'Nest',
        lastName: 'Catalog',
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

async function createFixtureOrder(
  prisma: PrismaService,
  input: { orderNumber: string; customerId: bigint; shopId?: bigint },
) {
  const now = new Date();
  return prisma.order.create({
    data: {
      orderNumber: input.orderNumber,
      status: 'pending',
      subtotal: '1000.00',
      discountAmount: '0.00',
      deliveryFee: '0.00',
      totalAmount: '1000.00',
      note: '',
      createdAt: now,
      updatedAt: now,
      customerId: input.customerId,
      shopId: input.shopId,
      paymentType: 'cash_paid',
      fulfillmentChannel: 'delivery',
      originalAmount: '1000.00',
      otherReceivable: '0.00',
      otherPayable: '0.00',
      cashReceive: '0.00',
      cashReceivedFromRoyal: '0.00',
      royalAmount: '0.00',
      royalPaymentStatus: '',
      royalReceiveAmount: '0.00',
      cashPaidAmount: '0.00',
    },
  });
}

async function cleanupCatalog(prisma: PrismaService): Promise<void> {
  const orders = await prisma.order.findMany({
    where: { orderNumber: { startsWith: 'ED-NESTCAT-' } },
    select: { id: true },
  });
  const orderIds = orders.map((order) => order.id);
  if (orderIds.length > 0) {
    await prisma.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
  }

  await prisma.customer.deleteMany({
    where: { phone: { startsWith: PHONE_PREFIX } },
  });
  await prisma.shop.deleteMany({
    where: {
      OR: [
        { phone: { startsWith: PHONE_PREFIX } },
        { name: { in: ['NuAura Catalog', 'Junior Catalog', 'Ezee Catalog', 'Inactive Shop Catalog', 'ရန်ကုန်ဆိုင်'] } },
      ],
    },
  });
  await prisma.product.deleteMany({
    where: { sku: { startsWith: 'NESTCAT-' } },
  });
}

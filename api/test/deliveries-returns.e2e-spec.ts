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
const PREFIX = 'nestdel_';
const PHONE = '0999399300001';

describe('Deliveries and returns (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let orderId: number;
  let orderItemId: number;
  let deliveryId: number;
  let returnId: number;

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
    await cleanup(prisma);
    await createFixtureUsers(prisma);
    const fixtures = await createOrderFixtures(prisma);
    orderId = fixtures.orderId;
    orderItemId = fixtures.orderItemId;
  });

  afterAll(async () => {
    await cleanup(prisma);
    await app.close();
  });

  async function authHeader(username: string) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login/')
      .send({ username, password: PASSWORD });
    return `Bearer ${response.body.data.access as string}`;
  }

  it('assigns a delivery and records a provider payment', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/deliveries/')
      .set('Authorization', authorization)
      .send({
        order: orderId,
        provider: 'royal',
        tracking_number: 'TRK-NEST-1',
        provider_charge: '2500.00',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('pending');
    deliveryId = created.body.data.id as number;

    const paid = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/payments/`)
      .set('Authorization', authorization)
      .send({ amount: '2500.00', method: 'aya_pay' });
    expect(paid.status).toBe(201);
    expect(paid.body.data.amount).toBe('2500.00');

    const listed = await request(app.getHttpServer())
      .get('/api/v1/deliveries/')
      .set('Authorization', authorization);
    expect(listed.status).toBe(200);
    expect(listed.body.meta.count).toBeGreaterThan(0);
  });

  it('creates a return, receives it, and records a refund', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/returns/')
      .set('Authorization', authorization)
      .send({
        order: orderId,
        reason: 'Damaged parcel',
        items: [{ order_item: orderItemId, quantity: '1.00' }],
      });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('requested');
    returnId = created.body.data.id as number;

    const approved = await request(app.getHttpServer())
      .post(`/api/v1/returns/${returnId}/status/`)
      .set('Authorization', authorization)
      .send({ status: 'approved' });
    expect(approved.status).toBe(200);

    const received = await request(app.getHttpServer())
      .post(`/api/v1/returns/${returnId}/status/`)
      .set('Authorization', authorization)
      .send({ status: 'received' });
    expect(received.status).toBe(200);

    const refund = await request(app.getHttpServer())
      .post(`/api/v1/returns/${returnId}/refunds/`)
      .set('Authorization', authorization)
      .send({ amount: '1500.00', method: 'cash' });
    expect(refund.status).toBe(201);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/returns/${returnId}/`)
      .set('Authorization', authorization);
    expect(detail.body.data.status).toBe('refunded');
  });
});

async function createFixtureUsers(prisma: PrismaService): Promise<void> {
  const roles = Object.fromEntries(
    (await prisma.role.findMany()).map((role) => [role.name, role.id]),
  );
  const password = await hashPassword(PASSWORD);
  await prisma.user.create({
    data: {
      username: `${PREFIX}staff`,
      password,
      email: `${PREFIX}staff@everywheredeli.local`,
      firstName: 'Nest',
      lastName: 'Delivery',
      isStaff: true,
      isSuperuser: false,
      isActive: true,
      dateJoined: new Date(),
      roleId: roles.staff,
    },
  });
}

async function createOrderFixtures(prisma: PrismaService) {
  const now = new Date();
  const customer = await prisma.customer.create({
    data: {
      name: 'Delivery Receiver',
      phone: PHONE,
      phone2: '',
      address: '',
      city: 'Yangon',
      township: 'Yangon',
      note: '',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  });
  const product = await prisma.product.create({
    data: {
      name: 'Returnable Item',
      sku: 'NESTDEL-001',
      description: '',
      price: '1500.00',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  });
  const order = await prisma.order.create({
    data: {
      orderNumber: 'ED-NESTDEL-0001',
      status: 'completed',
      subtotal: '1500.00',
      discountAmount: '0.00',
      deliveryFee: '0.00',
      totalAmount: '1500.00',
      note: '',
      createdAt: now,
      updatedAt: now,
      customerId: customer.id,
      paymentType: 'cash_paid',
      fulfillmentChannel: 'delivery',
      originalAmount: '1500.00',
      otherReceivable: '0.00',
      otherPayable: '0.00',
      cashReceive: '0.00',
      cashReceivedFromRoyal: '0.00',
      royalAmount: '0.00',
      royalPaymentStatus: '',
      royalReceiveAmount: '0.00',
      cashPaidAmount: '0.00',
      items: {
        create: {
          productId: product.id,
          productName: product.name,
          quantity: '1.00',
          unitPrice: '1500.00',
          subtotal: '1500.00',
        },
      },
    },
    include: { items: true },
  });
  return {
    orderId: Number(order.id),
    orderItemId: Number(order.items[0].id),
  };
}

async function cleanup(prisma: PrismaService): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { orderNumber: 'ED-NESTDEL-0001' },
    select: { id: true },
  });
  if (order) {
    const returns = await prisma.returnRequest.findMany({
      where: { orderId: order.id },
      select: { id: true },
    });
    const returnIds = returns.map((row) => row.id);
    if (returnIds.length > 0) {
      await prisma.refund.deleteMany({
        where: { returnRequestId: { in: returnIds } },
      });
      await prisma.returnItem.deleteMany({
        where: { returnRequestId: { in: returnIds } },
      });
      await prisma.returnRequest.deleteMany({
        where: { id: { in: returnIds } },
      });
    }
    const delivery = await prisma.delivery.findUnique({
      where: { orderId: order.id },
      select: { id: true },
    });
    if (delivery) {
      await prisma.deliveryPayment.deleteMany({
        where: { deliveryId: delivery.id },
      });
      await prisma.delivery.delete({ where: { id: delivery.id } });
    }
    await prisma.orderItem.deleteMany({ where: { orderId: order.id } });
    await prisma.order.delete({ where: { id: order.id } });
  }
  await prisma.customer.deleteMany({ where: { phone: PHONE } });
  await prisma.product.deleteMany({ where: { sku: 'NESTDEL-001' } });

  const users = await prisma.user.findMany({
    where: { username: { startsWith: PREFIX } },
    select: { id: true },
  });
  const ids = users.map((user) => user.id);
  if (ids.length > 0) {
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
}

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import ExcelJS from 'exceljs';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { hashPassword } from './../src/auth/password.js';
import { configureApp } from './../src/configure-app.js';
import { loadEnvFiles } from './../src/config/database-url.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { seedDefaultRoles } from './../prisma/seed.js';

const PASSWORD = 'StrongPass123!';
const PREFIX = 'nestord_';
const PHONE_PREFIX = '09992992';
const SKU_PREFIX = 'NESTORD-';

const TINY_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAALCAABAAEBAREA/8QAHwAAAQUBAQEBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/9j/4Q==',
  'base64',
);
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

describe('Orders and payments (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let shopId: number;
  let inactiveShopId: number;
  let customerId: number;
  let inactiveCustomerId: number;
  let productId: number;
  let inactiveProductId: number;
  let orderId: number;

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
    const fixtures = await createFixtureCatalog(prisma);
    shopId = fixtures.shopId;
    inactiveShopId = fixtures.inactiveShopId;
    customerId = fixtures.customerId;
    inactiveCustomerId = fixtures.inactiveCustomerId;
    productId = fixtures.productId;
    inactiveProductId = fixtures.inactiveProductId;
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

  function courierPayload(overrides: Record<string, unknown> = {}) {
    return {
      shop: shopId,
      customer: customerId,
      pickup_date: '2026-11-02',
      delivery_date: '2026-11-03',
      original_amount: '40800.00',
      delivery_fee: '4500.00',
      payment_type: 'cash_paid',
      fulfillment_channel: 'delivery',
      note: 'Courier job',
      ...overrides,
    };
  }

  async function createCourier(
    authorization: string,
    overrides: Record<string, unknown> = {},
  ) {
    return request(app.getHttpServer())
      .post('/api/v1/orders/')
      .set('Authorization', authorization)
      .send(courierPayload(overrides));
  }

  it('requires authentication for order lists, stats, export, and payments', async () => {
    for (const path of [
      '/api/v1/orders/',
      '/api/v1/orders/stats/',
      '/api/v1/orders/export/',
      '/api/v1/payments/',
    ]) {
      const response = await request(app.getHttpServer()).get(path);
      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    }
  });

  it('lets staff create a courier order and retrieve derived payment fields', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await createCourier(authorization);
    expect(created.status).toBe(201);
    expect(created.body.success).toBe(true);
    expect(created.body.data.order_number).toMatch(/^ED-\d{8}-\d{4}$/);
    expect(created.body.data.status).toBe('pending');
    expect(created.body.data.original_amount).toBe('40800.00');
    expect(created.body.data.delivery_fee).toBe('4500.00');
    expect(created.body.data.total_amount).toBe('45300.00');
    expect(created.body.data.payment_status).toBe('unpaid');
    expect(created.body.data.total_paid).toBe('0.00');
    expect(created.body.data.remaining_balance).toBe('45300.00');
    expect(created.body.data.items).toEqual([]);
    expect(created.body.data.payments).toEqual([]);
    expect(created.body.data.delivery_date).toBe('2026-11-03');
    orderId = created.body.data.id as number;

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderId}/`)
      .set('Authorization', authorization);
    expect(detail.status).toBe(200);
    expect(detail.body.data.customer.id).toBe(customerId);
    expect(detail.body.data.shop.id).toBe(shopId);
  });

  it('creates typed receivers, royal jobs, and explicit collect amounts', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const typed = await request(app.getHttpServer())
      .post('/api/v1/orders/')
      .set('Authorization', authorization)
      .send({
        shop: shopId,
        receiver_name: 'မောင်မောင်',
        receiver_phone: `${PHONE_PREFIX}00021`,
        receiver_phone2: `${PHONE_PREFIX}00022`,
        receiver_address: 'စမ်းချောင်း၊ ရန်ကုန်',
        receiver_city: 'Yangon',
        receiver_township: 'Sanchaung',
        delivery_date: '2026-11-03',
        original_amount: '10000.00',
        delivery_fee: '2000.00',
      });
    expect(typed.status).toBe(201);
    expect(typed.body.data.customer.name).toBe('မောင်မောင်');
    expect(typed.body.data.customer.township).toBe('Sanchaung');

    const defaults = await request(app.getHttpServer())
      .post('/api/v1/orders/')
      .set('Authorization', authorization)
      .send({
        shop: shopId,
        receiver_name: 'Default Place',
        receiver_phone: `${PHONE_PREFIX}00023`,
        delivery_date: '2026-11-03',
        original_amount: '1000.00',
        delivery_fee: '500.00',
      });
    expect(defaults.status).toBe(201);
    expect(defaults.body.data.customer.city).toBe('Yangon');
    expect(defaults.body.data.customer.township).toBe('Yangon');

    const royal = await createCourier(authorization, {
      fulfillment_channel: 'royal',
      royal_amount: '3500.00',
    });
    expect(royal.status).toBe(201);
    expect(royal.body.data.royal_amount).toBe('3500.00');
    expect(royal.body.data.total_amount).toBe('45300.00');

    const explicit = await createCourier(authorization, {
      payment_type: 'package_only',
      fulfillment_channel: 'freelance',
      total_amount: '50000.00',
      delivery_date: null,
    });
    expect(explicit.status).toBe(201);
    expect(explicit.body.data.total_amount).toBe('50000.00');
    expect(explicit.body.data.delivery_date).toBeNull();
  });

  it('rejects invalid courier creates', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const missingDate = await createCourier(authorization, {
      delivery_date: null,
    });
    expect(missingDate.status).toBe(400);
    expect(missingDate.body.errors.delivery_date).toBeDefined();

    const emptyItems = await createCourier(authorization, { items: [] });
    expect(emptyItems.status).toBe(400);

    const inactiveShop = await createCourier(authorization, {
      shop: inactiveShopId,
    });
    expect(inactiveShop.status).toBe(400);

    const inactiveCustomer = await createCourier(authorization, {
      customer: inactiveCustomerId,
    });
    expect(inactiveCustomer.status).toBe(400);

    const unknownCity = await request(app.getHttpServer())
      .post('/api/v1/orders/')
      .set('Authorization', authorization)
      .send({
        shop: shopId,
        receiver_name: 'Bad City',
        receiver_phone: `${PHONE_PREFIX}00024`,
        receiver_city: 'NotACity',
        receiver_township: 'Yangon',
        delivery_date: '2026-11-03',
        original_amount: '1000.00',
        delivery_fee: '500.00',
      });
    expect(unknownCity.status).toBe(400);
    expect(unknownCity.body.errors.receiver_city).toBeDefined();
  });

  it('creates legacy item orders and rejects inactive products', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders/')
      .set('Authorization', authorization)
      .send({
        shop: shopId,
        customer: customerId,
        delivery_date: '2026-11-03',
        items: [{ product: productId, quantity: '2.00' }],
        discount_amount: '500.00',
        delivery_fee: '2000.00',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.subtotal).toBe('3000.00');
    expect(created.body.data.total_amount).toBe('4500.00');
    expect(created.body.data.items).toHaveLength(1);

    const inactive = await request(app.getHttpServer())
      .post('/api/v1/orders/')
      .set('Authorization', authorization)
      .send({
        shop: shopId,
        customer: customerId,
        delivery_date: '2026-11-03',
        items: [{ product: inactiveProductId, quantity: '1.00' }],
      });
    expect(inactive.status).toBe(400);
  });

  it('records partial payments and updates remaining balance', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const payment = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/payments/`)
      .set('Authorization', authorization)
      .send({ amount: '4500.00', method: 'cash', reference_number: 'R-1' });
    expect(payment.status).toBe(201);
    expect(payment.body.data.amount).toBe('4500.00');
    expect(payment.body.data.order).toBe(orderId);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderId}/`)
      .set('Authorization', authorization);
    expect(detail.status).toBe(200);
    expect(detail.body.data.total_paid).toBe('4500.00');
    expect(detail.body.data.remaining_balance).toBe('40800.00');
    expect(detail.body.data.payment_status).toBe('partial');

    const history = await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderId}/payments/`)
      .set('Authorization', authorization);
    expect(history.status).toBe(200);
    expect(history.body.data).toHaveLength(1);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/payments/')
      .query({ order: orderId })
      .set('Authorization', authorization);
    expect(listed.status).toBe(200);
    expect(listed.body.meta.count).toBe(1);

    const retrieved = await request(app.getHttpServer())
      .get(`/api/v1/payments/${payment.body.data.id}/`)
      .set('Authorization', authorization);
    expect(retrieved.status).toBe(200);
    expect(retrieved.body.data.reference_number).toBe('R-1');
  });

  it('rejects overpay, zero amounts, and payments on cancelled orders', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const over = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/payments/`)
      .set('Authorization', authorization)
      .send({ amount: '50000.00', method: 'kpay' });
    expect(over.status).toBe(409);

    const zero = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/payments/`)
      .set('Authorization', authorization)
      .send({ amount: '0.00', method: 'cash' });
    expect(zero.status).toBe(400);
    expect(zero.body.errors.amount).toBeDefined();

    const admin = await authHeader(`${PREFIX}admin`);
    const created = await createCourier(admin, {
      original_amount: '1000.00',
      delivery_fee: '0.00',
    });
    const cancelledId = created.body.data.id as number;
    await request(app.getHttpServer())
      .post(`/api/v1/orders/${cancelledId}/cancel/`)
      .set('Authorization', admin)
      .expect(200);
    const blocked = await request(app.getHttpServer())
      .post(`/api/v1/orders/${cancelledId}/payments/`)
      .set('Authorization', authorization)
      .send({ amount: '100.00', method: 'cash' });
    expect(blocked.status).toBe(409);
  });

  it('lets delivery staff read orders and payments but not write them', async () => {
    const authorization = await authHeader(`${PREFIX}delivery`);
    await request(app.getHttpServer())
      .get('/api/v1/orders/')
      .set('Authorization', authorization)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderId}/`)
      .set('Authorization', authorization)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/payments/')
      .set('Authorization', authorization)
      .expect(200);

    const created = await createCourier(authorization);
    expect(created.status).toBe(403);
    const paid = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/payments/`)
      .set('Authorization', authorization)
      .send({ amount: '100.00', method: 'cash' });
    expect(paid.status).toBe(403);
  });

  it('searches, filters, and paginates orders', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const search = await request(app.getHttpServer())
      .get('/api/v1/orders/')
      .query({ search: 'Nest Order Shop' })
      .set('Authorization', authorization)
      .expect(200);
    expect(
      (search.body.data as Array<{ shop: { id: number } }>).some(
        (item) => item.shop.id === shopId,
      ),
    ).toBe(true);

    const unpaid = await request(app.getHttpServer())
      .get('/api/v1/orders/')
      .query({ payment_status: 'unpaid', shop: shopId })
      .set('Authorization', authorization)
      .expect(200);
    expect(
      (unpaid.body.data as Array<{ payment_status: string }>).every(
        (item) => item.payment_status === 'unpaid',
      ),
    ).toBe(true);

    const paged = await request(app.getHttpServer())
      .get('/api/v1/orders/')
      .query({ page_size: 1, shop: shopId })
      .set('Authorization', authorization)
      .expect(200);
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta.page_size).toBe(1);

    const invalid = await request(app.getHttpServer())
      .get('/api/v1/orders/')
      .query({ status: "' OR 1=1--" })
      .set('Authorization', authorization);
    expect(invalid.status).toBe(400);
    expect(invalid.body.errors.status).toBeDefined();
  });

  it('returns dashboard stats for cash revenue, debt, collect, and royal charges', async () => {
    const staff = await authHeader(`${PREFIX}staff`);
    const admin = await authHeader(`${PREFIX}admin`);
    const before = await request(app.getHttpServer())
      .get('/api/v1/orders/stats/')
      .set('Authorization', staff)
      .expect(200);

    const cashJob = await createCourier(staff, {
      original_amount: '10000.00',
      delivery_fee: '1500.00',
    });
    expect(cashJob.status).toBe(201);
    await request(app.getHttpServer())
      .post(`/api/v1/orders/${cashJob.body.data.id}/payments/`)
      .set('Authorization', staff)
      .send({ amount: '1500.00', method: 'cash' })
      .expect(201);

    const kpayJob = await createCourier(staff, {
      original_amount: '10000.00',
      delivery_fee: '1700.00',
    });
    await request(app.getHttpServer())
      .post(`/api/v1/orders/${kpayJob.body.data.id}/payments/`)
      .set('Authorization', staff)
      .send({ amount: '1700.00', method: 'kpay' })
      .expect(201);

    const royal = await createCourier(staff, {
      fulfillment_channel: 'royal',
      royal_amount: '2200.00',
      original_amount: '8000.00',
    });
    expect(royal.status).toBe(201);

    const settled = await createCourier(staff, { original_amount: '9000.00' });
    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${settled.body.data.id}/`)
      .set('Authorization', admin)
      .send({ cash_paid_at: '2026-12-08', cash_paid_amount: '9000.00' })
      .expect(200);

    const after = await request(app.getHttpServer())
      .get('/api/v1/orders/stats/')
      .set('Authorization', staff)
      .expect(200);

    expect(Number(after.body.data.total_revenue)).toBeCloseTo(
      Number(before.body.data.total_revenue) + 1500,
    );
    expect(Number(after.body.data.total_royal_charges)).toBeCloseTo(
      Number(before.body.data.total_royal_charges) + 2200,
    );
    expect(Number(after.body.data.outstanding_debt)).toBeGreaterThan(
      Number(before.body.data.outstanding_debt),
    );
    expect(Number(after.body.data.total_collect_amount)).toBeGreaterThan(
      Number(before.body.data.total_collect_amount),
    );
  });

  it('filters lists, stats, and export by created date range', async () => {
    const admin = await authHeader(`${PREFIX}admin`);
    const november = await createCourier(admin, { note: 'nov range' });
    const december = await createCourier(admin, { note: 'dec range' });
    await prisma.order.update({
      where: { id: november.body.data.id },
      data: { createdAt: new Date('2026-11-15T12:00:00.000Z') },
    });
    await prisma.order.update({
      where: { id: december.body.data.id },
      data: { createdAt: new Date('2026-12-10T12:00:00.000Z') },
    });

    const listed = await request(app.getHttpServer())
      .get('/api/v1/orders/')
      .query({
        created_from: '2026-12-01',
        created_to: '2026-12-31',
        shop: shopId,
      })
      .set('Authorization', admin)
      .expect(200);
    const ids = (listed.body.data as Array<{ id: number }>).map((row) => row.id);
    expect(ids).toContain(december.body.data.id);
    expect(ids).not.toContain(november.body.data.id);

    const exported = await exportOrders(admin, {
      created_from: '2026-12-01',
      created_to: '2026-12-31',
    });
    expect(exported.headers['content-disposition']).toContain(
      'orders-20261201-20261231.xlsx',
    );
    const numbers = await exportOrderNumbers(exported.body as Buffer);
    expect(numbers).toContain(december.body.data.order_number);
    expect(numbers).not.toContain(november.body.data.order_number);
  });

  it('lets admin change status, patch charges, and reject completed cancels', async () => {
    const admin = await authHeader(`${PREFIX}admin`);
    const created = await createCourier(admin);
    const id = created.body.data.id as number;

    const skipped = await request(app.getHttpServer())
      .post(`/api/v1/orders/${id}/status/`)
      .set('Authorization', admin)
      .send({ status: 'shipping' });
    expect(skipped.status).toBe(200);
    expect(skipped.body.data.status).toBe('shipping');

    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${id}/`)
      .set('Authorization', admin)
      .send({
        original_amount: '50000.00',
        delivery_fee: '5000.00',
        fulfillment_channel: 'royal',
        payment_type: 'deli_chgs_only',
        cash_paid_at: '2026-12-08',
        cash_paid_amount: '40800.00',
        royal_amount: '45300.00',
        royal_receive_date: '2026-12-09',
        royal_payment_status: 'received',
        royal_receive_amount: '45000.00',
      });
    expect(patched.status).toBe(200);
    expect(patched.body.data.total_amount).toBe('55000.00');
    expect(patched.body.data.royal_payment_status).toBe('received');
    expect(patched.body.data.cash_paid_at).toBe('2026-12-08');

    await request(app.getHttpServer())
      .post(`/api/v1/orders/${id}/status/`)
      .set('Authorization', admin)
      .send({ status: 'completed' })
      .expect(200);
    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/orders/${id}/cancel/`)
      .set('Authorization', admin);
    expect(cancelled.status).toBe(409);
    expect(cancelled.body.message).toBe(
      'Completed orders cannot be cancelled.',
    );
  });

  it('updates receiver fields and blocks edits on inactive shops', async () => {
    const admin = await authHeader(`${PREFIX}admin`);
    const created = await createCourier(admin);
    const id = created.body.data.id as number;
    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${id}/`)
      .set('Authorization', admin)
      .send({
        receiver_name: 'Su Su',
        receiver_phone: `${PHONE_PREFIX}00031`,
        receiver_phone2: `${PHONE_PREFIX}00032`,
        receiver_address: 'Bahan',
        receiver_city: 'Yangon',
        receiver_township: 'Bahan',
        original_amount: '50000.00',
        note: 'Updated job',
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.customer.phone).toBe(`${PHONE_PREFIX}00031`);
    expect(updated.body.data.customer.township).toBe('Bahan');
    expect(updated.body.data.note).toBe('Updated job');

    await prisma.shop.update({
      where: { id: shopId },
      data: { isActive: false, updatedAt: new Date() },
    });
    const blocked = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${id}/`)
      .set('Authorization', admin)
      .send({ note: 'same inactive shop' });
    expect(blocked.status).toBe(400);
    expect(blocked.body.errors.shop).toBeDefined();
    await prisma.shop.update({
      where: { id: shopId },
      data: { isActive: true, updatedAt: new Date() },
    });
  });

  it('returns a 404 envelope for a missing order or payment', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const order = await request(app.getHttpServer())
      .get('/api/v1/orders/999999991/')
      .set('Authorization', authorization);
    expect(order.status).toBe(404);
    expect(order.body.data).toEqual({});

    const payment = await request(app.getHttpServer())
      .get('/api/v1/payments/999999991/')
      .set('Authorization', authorization);
    expect(payment.status).toBe(404);
    expect(payment.body.data).toEqual({});
  });

  it('lets admin upload, replace, and delete a parcel photo', async () => {
    const authorization = await authHeader(`${PREFIX}admin`);
    const uploaded = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/parcel-photo/`)
      .set('Authorization', authorization)
      .attach('parcel_photo', TINY_JPEG, {
        filename: 'parcel.jpg',
        contentType: 'image/jpeg',
      });
    expect(uploaded.status).toBe(200);
    expect(uploaded.body.data.parcel_photo).toContain('/media/orders/parcels/');

    const replaced = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/parcel-photo/`)
      .set('Authorization', authorization)
      .attach('parcel_photo', TINY_PNG, {
        filename: 'parcel.png',
        contentType: 'image/png',
      });
    expect(replaced.status).toBe(200);
    expect(replaced.body.data.parcel_photo).toContain('.png');

    const deleted = await request(app.getHttpServer())
      .delete(`/api/v1/orders/${orderId}/parcel-photo/`)
      .set('Authorization', authorization);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.parcel_photo).toBeNull();
  });

  it('rejects invalid parcel photos and non-admin uploads', async () => {
    const admin = await authHeader(`${PREFIX}admin`);
    const rejected = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/parcel-photo/`)
      .set('Authorization', admin)
      .attach('parcel_photo', Buffer.from('%PDF-1.4 fake'), {
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      });
    expect(rejected.status).toBe(400);

    const staff = await authHeader(`${PREFIX}staff`);
    const staffBlocked = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/parcel-photo/`)
      .set('Authorization', staff)
      .attach('parcel_photo', TINY_JPEG, {
        filename: 'parcel.jpg',
        contentType: 'image/jpeg',
      });
    expect(staffBlocked.status).toBe(403);
  });

  it('forbids staff from patching or cancelling orders', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/`)
      .set('Authorization', authorization)
      .send({ note: 'nope' });
    expect(patched.status).toBe(403);

    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/cancel/`)
      .set('Authorization', authorization);
    expect(cancelled.status).toBe(403);
  });

  it('exports a filtered xlsx attachment', async () => {
    const authorization = await authHeader(`${PREFIX}staff`);
    const exported = await exportOrders(authorization, { shop: shopId });
    expect(exported.status).toBe(200);
    expect(exported.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(exported.headers['content-disposition']).toContain('attachment;');
    expect((exported.body as Buffer).subarray(0, 2).toString()).toBe('PK');

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(exported.body as Buffer);
    const sheet = workbook.worksheets[0];
    const header = sheet.getRow(1).values as Array<string | undefined>;
    expect(header).toContain('Order number');
    expect(header).toContain('City');
    expect(header).toContain('Township');
  });

  async function exportOrders(
    authorization: string,
    query: Record<string, string | number>,
  ) {
    return request(app.getHttpServer())
      .get('/api/v1/orders/export/')
      .query(query)
      .set('Authorization', authorization)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });
  }
});

async function exportOrderNumbers(bytes: Buffer): Promise<string[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  const sheet = workbook.worksheets[0];
  const numbers: string[] = [];
  sheet.eachRow((row, index) => {
    if (index === 1) {
      return;
    }
    const value = row.getCell(1).value;
    if (typeof value === 'string') {
      numbers.push(value);
    }
  });
  return numbers;
}

async function createFixtureUsers(prisma: PrismaService): Promise<void> {
  const roles = Object.fromEntries(
    (await prisma.role.findMany()).map((role) => [role.name, role.id]),
  );
  const password = await hashPassword(PASSWORD);
  const now = new Date();
  const fixtures = [
    { username: `${PREFIX}admin`, role: 'admin', superuser: true },
    { username: `${PREFIX}staff`, role: 'staff', superuser: false },
    { username: `${PREFIX}delivery`, role: 'delivery_staff', superuser: false },
  ] as const;

  for (const fixture of fixtures) {
    await prisma.user.create({
      data: {
        username: fixture.username,
        password,
        email: `${fixture.username}@everywheredeli.local`,
        firstName: 'Nest',
        lastName: 'Orders',
        isStaff: true,
        isSuperuser: fixture.superuser,
        isActive: true,
        dateJoined: now,
        roleId: roles[fixture.role],
      },
    });
  }
}

async function createFixtureCatalog(prisma: PrismaService) {
  const now = new Date();
  const shop = await prisma.shop.create({
    data: {
      name: 'Nest Order Shop',
      phone: `${PHONE_PREFIX}99999`,
      address: '',
      note: '',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  });
  const inactiveShop = await prisma.shop.create({
    data: {
      name: 'Nest Closed Shop',
      phone: `${PHONE_PREFIX}99998`,
      address: '',
      note: '',
      isActive: false,
      createdAt: now,
      updatedAt: now,
    },
  });
  const customer = await prisma.customer.create({
    data: {
      name: 'Nest Order Receiver',
      phone: `${PHONE_PREFIX}10001`,
      phone2: `${PHONE_PREFIX}10002`,
      address: 'Sanchaung',
      city: 'Yangon',
      township: 'Yangon',
      note: '',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  });
  const inactiveCustomer = await prisma.customer.create({
    data: {
      name: 'Nest Inactive Receiver',
      phone: `${PHONE_PREFIX}10003`,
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
  const product = await prisma.product.create({
    data: {
      name: 'Nest Cola',
      sku: `${SKU_PREFIX}001`,
      description: '',
      price: '1500.00',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  });
  const inactiveProduct = await prisma.product.create({
    data: {
      name: 'Nest Hidden',
      sku: `${SKU_PREFIX}HIDDEN`,
      description: '',
      price: '800.00',
      isActive: false,
      createdAt: now,
      updatedAt: now,
    },
  });
  return {
    shopId: Number(shop.id),
    inactiveShopId: Number(inactiveShop.id),
    customerId: Number(customer.id),
    inactiveCustomerId: Number(inactiveCustomer.id),
    productId: Number(product.id),
    inactiveProductId: Number(inactiveProduct.id),
  };
}

async function cleanup(prisma: PrismaService): Promise<void> {
  const customers = await prisma.customer.findMany({
    where: { phone: { startsWith: PHONE_PREFIX } },
    select: { id: true },
  });
  const customerIds = customers.map((customer) => customer.id);
  const shops = await prisma.shop.findMany({
    where: { phone: { startsWith: PHONE_PREFIX } },
    select: { id: true },
  });
  const shopIds = shops.map((shop) => shop.id);
  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { customerId: { in: customerIds.length ? customerIds : [-1] } },
        { shopId: { in: shopIds.length ? shopIds : [-1] } },
      ],
    },
    select: { id: true },
  });
  const orderIds = orders.map((order) => order.id);
  if (orderIds.length > 0) {
    await prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
  }
  await prisma.customer.deleteMany({
    where: { phone: { startsWith: PHONE_PREFIX } },
  });
  await prisma.shop.deleteMany({
    where: { phone: { startsWith: PHONE_PREFIX } },
  });
  await prisma.product.deleteMany({
    where: { sku: { startsWith: SKU_PREFIX } },
  });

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

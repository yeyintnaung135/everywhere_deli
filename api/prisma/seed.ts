import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/auth/password.js';
import {
  ensureDatabaseUrl,
  mysqlPoolConfig,
} from '../src/config/database-url.js';

export const DEMO_PASSWORD = 'DeliDemo123!';

export const DEFAULT_ROLES = [
  {
    name: 'superuser',
    description: 'Legacy superuser role retained for historical rows.',
  },
  {
    name: 'admin',
    description: 'Can create Admin, Manager, Staff, and Delivery Staff users.',
  },
  {
    name: 'manager',
    description: 'Can create Staff and Delivery Staff users.',
  },
  {
    name: 'staff',
    description: 'Can operate assigned business workflows.',
  },
  {
    name: 'delivery_staff',
    description: 'Can operate delivery workflows.',
  },
] as const;

const ROLE_FLAGS: Record<string, { isStaff: boolean; isSuperuser: boolean }> = {
  admin: { isStaff: true, isSuperuser: true },
  manager: { isStaff: true, isSuperuser: false },
  staff: { isStaff: true, isSuperuser: false },
  delivery_staff: { isStaff: true, isSuperuser: false },
};

export async function seedDefaultRoles(prisma: PrismaClient): Promise<void> {
  const now = new Date();
  for (const role of DEFAULT_ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: {
        name: role.name,
        description: role.description,
        createdAt: now,
        updatedAt: now,
      },
    });
  }
}

export async function seedDemoData(prisma: PrismaClient): Promise<void> {
  await seedDefaultRoles(prisma);
  const roles = Object.fromEntries(
    (await prisma.role.findMany()).map((role) => [role.name, role.id]),
  );
  const password = await hashPassword(DEMO_PASSWORD);
  const now = new Date();

  const users = [
    {
      username: 'superadmin',
      email: 'superadmin@everywheredeli.local',
      firstName: 'Store',
      lastName: 'Admin',
      role: 'admin',
    },
    {
      username: 'admin',
      email: 'admin@everywheredeli.local',
      firstName: 'Store',
      lastName: 'Manager',
      role: 'manager',
    },
    {
      username: 'manager',
      email: 'manager@everywheredeli.local',
      firstName: 'Ops',
      lastName: 'Manager',
      role: 'manager',
    },
    {
      username: 'staff',
      email: 'staff@everywheredeli.local',
      firstName: 'Counter',
      lastName: 'Staff',
      role: 'staff',
    },
    {
      username: 'staff2',
      email: 'staff2@everywheredeli.local',
      firstName: 'Floor',
      lastName: 'Staff',
      role: 'staff',
    },
    {
      username: 'delivery',
      email: 'delivery@everywheredeli.local',
      firstName: 'Route',
      lastName: 'Delivery',
      role: 'delivery_staff',
    },
  ] as const;

  for (const user of users) {
    const flags = ROLE_FLAGS[user.role];
    await prisma.user.upsert({
      where: { username: user.username },
      update: {
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isActive: true,
        isStaff: flags.isStaff,
        isSuperuser: flags.isSuperuser,
        roleId: roles[user.role],
        password,
      },
      create: {
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        password,
        isActive: true,
        isStaff: flags.isStaff,
        isSuperuser: flags.isSuperuser,
        dateJoined: now,
        roleId: roles[user.role],
      },
    });
  }

  const customers = [
    { name: 'Aung Aung', phone: '09123456789', address: 'Sanchaung, Yangon' },
    { name: 'Su Su', phone: '09987654321', address: 'Kamayut, Yangon' },
    { name: 'Kyaw Kyaw', phone: '09456789123', address: 'Hlaing, Yangon' },
    { name: 'Mya Mya', phone: '09777777777', address: 'Bahan, Yangon' },
    { name: 'Mg Mg', phone: '09222222222', address: 'Mayangone, Yangon' },
  ];
  const customerByPhone = new Map<string, bigint>();
  for (const customer of customers) {
    const existing = await prisma.customer.findFirst({
      where: { phone: customer.phone },
    });
    const row = existing
      ? await prisma.customer.update({
          where: { id: existing.id },
          data: {
            name: customer.name,
            address: customer.address,
            updatedAt: now,
          },
        })
      : await prisma.customer.create({
          data: {
            name: customer.name,
            phone: customer.phone,
            phone2: '',
            address: customer.address,
            city: 'Yangon',
            township: 'Yangon',
            note: '',
            isActive: true,
            createdAt: now,
            updatedAt: now,
          },
        });
    customerByPhone.set(customer.phone, row.id);
  }

  const products = [
    ['PRD-001', 'Coca Cola', '1500'],
    ['PRD-002', 'Pepsi', '1500'],
    ['PRD-003', 'Potato Chips', '2500'],
    ['PRD-004', 'Instant Noodles', '1200'],
    ['PRD-005', 'Mineral Water', '800'],
    ['PRD-006', 'Coffee Mix', '1800'],
    ['PRD-007', 'Chocolate', '3000'],
    ['PRD-008', 'Milk', '2500'],
  ] as const;
  const productBySku = new Map<string, { id: bigint; name: string; price: string }>();
  for (const [sku, name, price] of products) {
    const row = await prisma.product.upsert({
      where: { sku },
      update: { name, price, isActive: true, updatedAt: now },
      create: {
        sku,
        name,
        description: '',
        price,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    productBySku.set(sku, { id: row.id, name: row.name, price });
  }

  let shop = await prisma.shop.findFirst({ where: { name: 'Demo Shop' } });
  if (!shop) {
    shop = await prisma.shop.create({
      data: {
        name: 'Demo Shop',
        phone: '09111000111',
        address: 'Yangon',
        note: '',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });
  }

  const orders = [
    {
      number: 'ED-2026-0001',
      customer: '09123456789',
      status: 'completed',
      items: [
        ['PRD-001', 2],
        ['PRD-003', 1],
      ] as const,
      deliveryFee: '2000',
      payment: ['cash', 'completed', '5000'] as const,
      provider: 'royal',
      providerCharge: '2500',
      deliveryPayment: ['aya_pay', 'completed', '2500'] as const,
      deliveryStatus: 'delivered',
    },
    {
      number: 'ED-2026-0002',
      customer: '09987654321',
      status: 'confirmed',
      items: [
        ['PRD-004', 3],
        ['PRD-005', 2],
      ] as const,
      deliveryFee: '2500',
      payment: ['kpay', 'completed', '6000'] as const,
      provider: 'biker',
      providerCharge: '3000',
      deliveryPayment: ['cash', 'completed', '3000'] as const,
      deliveryStatus: 'in_transit',
    },
    {
      number: 'ED-2026-0003',
      customer: '09456789123',
      status: 'pending',
      items: [
        ['PRD-006', 2],
        ['PRD-007', 1],
      ] as const,
      deliveryFee: '2000',
      payment: null,
      provider: 'royal',
      providerCharge: '2500',
      deliveryPayment: null,
      deliveryStatus: 'pending',
    },
    {
      number: 'ED-2026-0004',
      customer: '09777777777',
      status: 'processing',
      items: [
        ['PRD-002', 4],
        ['PRD-008', 2],
      ] as const,
      deliveryFee: '3000',
      payment: ['kpay', 'completed', '5000'] as const,
      provider: 'biker',
      providerCharge: '3500',
      deliveryPayment: ['kpay', 'completed', '3500'] as const,
      deliveryStatus: 'assigned',
    },
    {
      number: 'ED-2026-0005',
      customer: '09222222222',
      status: 'cancelled',
      items: [
        ['PRD-001', 1],
        ['PRD-005', 2],
      ] as const,
      deliveryFee: '2000',
      payment: null,
      provider: 'royal',
      providerCharge: '2500',
      deliveryPayment: null,
      deliveryStatus: 'cancelled',
    },
  ];

  for (const data of orders) {
    const existing = await prisma.order.findUnique({
      where: { orderNumber: data.number },
      include: { items: true },
    });
    let subtotal = 0;
    const itemRows = data.items.map(([sku, quantity]) => {
      const product = productBySku.get(sku)!;
      const itemSubtotal = Number(product.price) * quantity;
      subtotal += itemSubtotal;
      return {
        productId: product.id,
        productName: product.name,
        quantity: quantity.toFixed(2),
        unitPrice: Number(product.price).toFixed(2),
        subtotal: itemSubtotal.toFixed(2),
      };
    });
    const totalAmount = (subtotal + Number(data.deliveryFee)).toFixed(2);

    const order =
      existing ??
      (await prisma.order.create({
        data: {
          orderNumber: data.number,
          customerId: customerByPhone.get(data.customer)!,
          shopId: shop.id,
          status: data.status,
          deliveryFee: data.deliveryFee,
          discountAmount: '0.00',
          subtotal: subtotal.toFixed(2),
          totalAmount,
          originalAmount: subtotal.toFixed(2),
          paymentType: 'cash_paid',
          fulfillmentChannel: 'delivery',
          otherReceivable: '0.00',
          otherPayable: '0.00',
          cashReceive: '0.00',
          cashReceivedFromRoyal: '0.00',
          royalAmount: '0.00',
          royalPaymentStatus: '',
          royalReceiveAmount: '0.00',
          cashPaidAmount: '0.00',
          note: 'Demo order',
          createdAt: now,
          updatedAt: now,
          items: { create: itemRows },
        },
      }));

    if (data.payment) {
      const [method, status, amount] = data.payment;
      const payment = await prisma.payment.findFirst({
        where: {
          orderId: order.id,
          referenceNumber: `DEMO-${data.number}`,
        },
      });
      if (!payment) {
        await prisma.payment.create({
          data: {
            orderId: order.id,
            amount,
            method,
            status,
            referenceNumber: `DEMO-${data.number}`,
            note: 'Demo payment',
            paidAt: now,
            createdAt: now,
          },
        });
      }
    }

    const delivery = await prisma.delivery.upsert({
      where: { orderId: order.id },
      update: {
        provider: data.provider,
        providerCharge: data.providerCharge,
        status: data.deliveryStatus,
        note: 'Demo delivery',
        updatedAt: now,
      },
      create: {
        orderId: order.id,
        provider: data.provider,
        trackingNumber: '',
        riderName: '',
        riderPhone: '',
        providerCharge: data.providerCharge,
        status: data.deliveryStatus,
        note: 'Demo delivery',
        createdAt: now,
        updatedAt: now,
      },
    });

    if (data.deliveryPayment) {
      const [method, status, amount] = data.deliveryPayment;
      const existingPayment = await prisma.deliveryPayment.findFirst({
        where: { deliveryId: delivery.id, note: 'Demo provider payment' },
      });
      if (!existingPayment) {
        await prisma.deliveryPayment.create({
          data: {
            deliveryId: delivery.id,
            amount,
            method,
            status,
            referenceNumber: `DEL-${data.number}`,
            note: 'Demo provider payment',
            paidAt: now,
            createdAt: now,
          },
        });
      }
    }
  }
}

async function main(): Promise<void> {
  ensureDatabaseUrl();
  const prisma = new PrismaClient({
    adapter: new PrismaMariaDb(mysqlPoolConfig()),
  });

  try {
    await seedDemoData(prisma);
    console.log('Seeded EverywhereDeli demo data.');
    console.log(`Demo login accounts use password ${DEMO_PASSWORD}`);
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectRun = process.argv[1]?.includes('seed');
if (isDirectRun) {
  await main();
}

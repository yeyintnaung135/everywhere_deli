import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import type {
  Customer,
  Order,
  OrderItem,
  Payment,
  Prisma,
  Shop,
} from '../generated/prisma/client.js';
import { parseResourceId, serializeId } from '../common/catalog.js';
import {
  parseDateOnly,
  parseOptionalDateParam,
  serializeDateOnly,
  serializeDateTime,
  startOfNextUtcDay,
  startOfUtcDay,
} from '../common/dates.js';
import { ConflictError } from '../common/errors.js';
import {
  DEFAULT_LOCATION,
  INVALID_CITY,
  INVALID_TOWNSHIP,
  canonicalizeCity,
  canonicalizeTownship,
} from '../common/locations.js';
import { mediaRoot, publicMediaUrl } from '../common/media.js';
import {
  addMoney,
  money,
  moneyGt,
  moneyLt,
  moneyLte,
  moneyString,
  mulMoney,
  parseMoneyField,
  subMoney,
} from '../common/money.js';
import { paginatedResult, resolvePagination } from '../common/pagination.js';
import {
  cleanPhone,
  cleanPlainText,
  asText,
  cleanSearch,
  fieldError,
} from '../common/plain-text.js';
import { parseChoice, parseOptionalInt } from '../common/query.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  DELIVERY_DATE_REQUIRED,
  DERIVED_PAYMENT_STATUSES,
  FULFILLMENT_CHANNELS,
  ORDER_PAYMENT_TYPES,
  ORDER_STATUSES,
  type DerivedPaymentStatus,
} from './constants.js';
import type {
  OrderCreateDto,
  OrderItemWriteDto,
  OrderListQueryDto,
  OrderStatsQueryDto,
  OrderUpdateDto,
} from './dto.js';
import { exportFilename, ordersWorkbookBytes } from './export.js';
import {
  parcelPhotoRelativePath,
  validateParcelPhotoFile,
} from './parcel-photo.js';

const ORDER_NOT_FOUND = 'Order not found.';

const orderInclude = {
  customer: true,
  shop: true,
  items: true,
  payments: { orderBy: { createdAt: 'desc' as const } },
} satisfies Prisma.OrderInclude;

type LoadedOrder = Order & {
  customer: Customer;
  shop: Shop | null;
  items: OrderItem[];
  payments: Payment[];
};

type PreparedItem = {
  productId: bigint;
  productName: string;
  quantity: string;
  unitPrice: string;
  subtotal: string;
};

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: OrderListQueryDto, request?: Request) {
    const { page, pageSize, skip } = resolvePagination(query);
    const orders = await this.findFilteredOrders(query);
    const pageRows = orders.slice(skip, skip + pageSize);
    return paginatedResult(
      pageRows.map((order) => serializeOrder(order, request, false)),
      orders.length,
      page,
      pageSize,
    );
  }

  async stats(query: OrderStatsQueryDto) {
    const createdFrom = parseOptionalDateParam(query.created_from, 'created_from');
    const createdTo = parseOptionalDateParam(query.created_to, 'created_to');
    const createdAt = createdRange(createdFrom, createdTo);

    const cashPaidOrders = await this.prisma.order.findMany({
      where: {
        status: { not: 'cancelled' },
        payments: { some: { status: 'completed', method: 'cash' } },
        ...(createdAt ? { createdAt } : {}),
      },
      select: { deliveryFee: true },
    });
    const outstanding = await this.prisma.order.aggregate({
      where: {
        cashPaidAt: null,
        status: { not: 'cancelled' },
        ...(createdAt ? { createdAt } : {}),
      },
      _sum: { originalAmount: true },
    });
    const collect = await this.prisma.order.aggregate({
      where: {
        status: { not: 'cancelled' },
        ...(createdAt ? { createdAt } : {}),
      },
      _sum: { totalAmount: true },
    });
    const royal = await this.prisma.order.aggregate({
      where: {
        fulfillmentChannel: 'royal',
        status: { not: 'cancelled' },
        ...(createdAt ? { createdAt } : {}),
      },
      _sum: { royalAmount: true },
    });

    const totalRevenue = cashPaidOrders.reduce(
      (sum, order) => addMoney(sum, order.deliveryFee),
      money(0),
    );

    return {
      total_revenue: moneyString(totalRevenue),
      outstanding_debt: moneyString(outstanding._sum.originalAmount ?? 0),
      total_collect_amount: moneyString(collect._sum.totalAmount ?? 0),
      total_royal_charges: moneyString(royal._sum.royalAmount ?? 0),
    };
  }

  async export(query: OrderListQueryDto) {
    const createdFrom = parseOptionalDateParam(query.created_from, 'created_from');
    const createdTo = parseOptionalDateParam(query.created_to, 'created_to');
    const orders = await this.findFilteredOrders(query);
    const bytes = await ordersWorkbookBytes(
      orders.map((order) => ({
        orderNumber: order.orderNumber,
        shopName: order.shop?.name ?? '',
        customerName: order.customer.name,
        customerPhone: order.customer.phone,
        customerPhone2: order.customer.phone2 ?? '',
        customerAddress: order.customer.address ?? '',
        customerCity: order.customer.city ?? '',
        customerTownship: order.customer.township ?? '',
        pickupDate: order.pickupDate,
        deliveryDate: order.deliveryDate,
        originalAmount: order.originalAmount,
        deliveryFee: order.deliveryFee,
        totalAmount: order.totalAmount,
        paymentType: order.paymentType,
        fulfillmentChannel: order.fulfillmentChannel,
        paymentStatus: derivedPayment(order).paymentStatus,
        status: order.status,
        createdAt: order.createdAt,
        note: order.note,
      })),
    );
    return {
      bytes,
      filename: exportFilename({ createdFrom, createdTo }),
    };
  }

  async get(orderId: string, request?: Request) {
    return serializeOrder(await this.requireOrder(orderId), request, true);
  }

  async create(body: OrderCreateDto, request?: Request) {
    const customer = await this.resolveCreateCustomer(body);
    const shop = await this.requireActiveShop(body.shop, true);
    const channel = body.fulfillment_channel ?? 'delivery';
    const deliveryDate = parseDateOnly(body.delivery_date, 'delivery_date');
    ensureDeliveryDate(channel, deliveryDate);

    const prepared = body.items?.length
      ? await this.prepareItems(body.items)
      : [];
    if (body.items && body.items.length === 0) {
      fieldError(
        'items',
        'Omit items for courier jobs, or provide at least one item.',
      );
    }

    const totals = prepared.length
      ? totalsFromItems(prepared, body.discount_amount, body.delivery_fee)
      : totalsFromCod(
          body.original_amount,
          body.delivery_fee,
          body.total_amount,
          body.discount_amount,
        );

    const now = new Date();
    let created: LoadedOrder | null = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const orderNumber = await this.nextOrderNumber();
        const order = await this.prisma.order.create({
          data: {
            orderNumber,
            shopId: shop.id,
            customerId: customer.id,
            pickupDate: parseDateOnly(body.pickup_date, 'pickup_date'),
            deliveryDate,
            status: 'pending',
            paymentType: body.payment_type ?? 'cash_paid',
            fulfillmentChannel: channel,
            originalAmount: totals.originalAmount,
            subtotal: totals.subtotal,
            discountAmount: totals.discountAmount,
            deliveryFee: totals.deliveryFee,
            totalAmount: totals.totalAmount,
            otherReceivable: parseMoneyField(
              body.other_receivable ?? '0',
              'other_receivable',
            ),
            otherPayable: parseMoneyField(
              body.other_payable ?? '0',
              'other_payable',
            ),
            cashReceive: parseMoneyField(body.cash_receive ?? '0', 'cash_receive'),
            cashReceivedFromRoyal: parseMoneyField(
              body.cash_received_from_royal ?? '0',
              'cash_received_from_royal',
            ),
            royalAmount: parseMoneyField(body.royal_amount ?? '0', 'royal_amount'),
            royalReceiveDate: parseDateOnly(
              body.royal_receive_date,
              'royal_receive_date',
            ),
            royalPaymentStatus: cleanPlainText(body.royal_payment_status ?? '', {
              field: 'royal_payment_status',
              maxLength: 30,
            }),
            royalReceiveAmount: parseMoneyField(
              body.royal_receive_amount ?? '0',
              'royal_receive_amount',
            ),
            cashPaidAt: parseDateOnly(body.cash_paid_at, 'cash_paid_at'),
            cashPaidAmount: parseMoneyField(
              body.cash_paid_amount ?? '0',
              'cash_paid_amount',
            ),
            note: cleanPlainText(body.note ?? '', {
              field: 'note',
              maxLength: 2000,
              allowNewlines: true,
            }),
            createdAt: now,
            updatedAt: now,
            items: prepared.length
              ? {
                  create: prepared.map((item) => ({
                    productId: item.productId,
                    productName: item.productName,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                    subtotal: item.subtotal,
                  })),
                }
              : undefined,
          },
          include: orderInclude,
        });
        created = order;
        break;
      } catch (error) {
        if (!isUniqueOrderNumber(error) || attempt === 4) {
          throw error;
        }
      }
    }
    if (!created) {
      throw new ConflictError('Could not allocate a unique order number.');
    }
    return serializeOrder(created, request, true);
  }

  async update(orderId: string, body: OrderUpdateDto, request?: Request) {
    const existing = await this.requireOrder(orderId);
    ensureLinkedShopActive(existing);

    const customer = await this.resolveUpdateCustomer(body, existing);
    let shop = existing.shop;
    if (body.shop !== undefined) {
      shop = await this.requireActiveShop(body.shop, true);
    }

    const channel = body.fulfillment_channel ?? existing.fulfillmentChannel;
    const deliveryDate =
      body.delivery_date !== undefined
        ? parseDateOnly(body.delivery_date, 'delivery_date')
        : existing.deliveryDate;
    ensureDeliveryDate(channel, deliveryDate);

    if (body.items && body.items.length === 0) {
      fieldError('items', 'At least one order item is required.');
    }

    const moneyEdit =
      body.items !== undefined ||
      body.discount_amount !== undefined ||
      body.delivery_fee !== undefined ||
      body.original_amount !== undefined ||
      body.total_amount !== undefined;

    let totals:
      | {
          originalAmount: string;
          subtotal: string;
          discountAmount: string;
          deliveryFee: string;
          totalAmount: string;
        }
      | undefined;
    let prepared: PreparedItem[] | undefined;
    if (moneyEdit) {
      if (body.items) {
        prepared = await this.prepareItems(body.items);
        totals = totalsFromItems(
          prepared,
          body.discount_amount ?? existing.discountAmount,
          body.delivery_fee ?? existing.deliveryFee,
        );
      } else {
        totals = totalsFromCod(
          body.original_amount ?? existing.originalAmount,
          body.delivery_fee ?? existing.deliveryFee,
          body.total_amount,
          body.discount_amount ?? existing.discountAmount,
        );
      }
      const paid = derivedPayment(existing).totalPaid;
      if (moneyLt(totals.totalAmount, paid)) {
        throw new ConflictError(
          'Order total cannot be lower than completed payments already recorded.',
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (prepared) {
        await tx.orderItem.deleteMany({ where: { orderId: existing.id } });
        if (prepared.length) {
          await tx.orderItem.createMany({
            data: prepared.map((item) => ({
              orderId: existing.id,
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              subtotal: item.subtotal,
            })),
          });
        }
      }

      const data: Prisma.OrderUncheckedUpdateInput = {
        updatedAt: new Date(),
        customerId: customer.id,
        shopId: shop?.id ?? null,
        fulfillmentChannel: channel,
        deliveryDate,
      };
      if (body.note !== undefined) {
        data.note = cleanPlainText(body.note, {
          field: 'note',
          maxLength: 2000,
          allowNewlines: true,
        });
      }
      if (body.pickup_date !== undefined) {
        data.pickupDate = parseDateOnly(body.pickup_date, 'pickup_date');
      }
      if (body.payment_type !== undefined) {
        data.paymentType = body.payment_type;
      }
      if (totals) {
        data.originalAmount = totals.originalAmount;
        data.subtotal = totals.subtotal;
        data.discountAmount = totals.discountAmount;
        data.deliveryFee = totals.deliveryFee;
        data.totalAmount = totals.totalAmount;
      }
      applySettlement(data, body);
      if (body.status !== undefined) {
        applyStatusTransition(existing.status, body.status);
        data.status = body.status;
      }
      return tx.order.update({
        where: { id: existing.id },
        data,
        include: orderInclude,
      });
    });

    return serializeOrder(updated, request, true);
  }

  async changeStatus(orderId: string, status: string, request?: Request) {
    const order = await this.requireOrder(orderId);
    ensureLinkedShopActive(order);
    applyStatusTransition(order.status, status);
    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: { status, updatedAt: new Date() },
      include: orderInclude,
    });
    return serializeOrder(updated, request, true);
  }

  async cancel(orderId: string, request?: Request) {
    return this.changeStatus(orderId, 'cancelled', request);
  }

  async setParcelPhoto(
    orderId: string,
    file: Express.Multer.File | undefined,
    request?: Request,
  ) {
    const photo = validateParcelPhotoFile(file);
    const order = await this.requireOrder(orderId);
    const relativePath = parcelPhotoRelativePath(photo.originalname);
    const absolutePath = resolve(mediaRoot(), relativePath);
    const { writeFile } = await import('node:fs/promises');
    await writeFile(absolutePath, photo.buffer);
    if (order.parcelPhoto) {
      await removeMediaFile(order.parcelPhoto);
    }
    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: { parcelPhoto: relativePath, updatedAt: new Date() },
      include: orderInclude,
    });
    return serializeOrder(updated, request, true);
  }

  async clearParcelPhoto(orderId: string, request?: Request) {
    const order = await this.requireOrder(orderId);
    if (order.parcelPhoto) {
      await removeMediaFile(order.parcelPhoto);
    }
    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: { parcelPhoto: null, updatedAt: new Date() },
      include: orderInclude,
    });
    return serializeOrder(updated, request, true);
  }

  async requireOrder(orderId: string): Promise<LoadedOrder> {
    const id = parseResourceId(orderId, ORDER_NOT_FOUND);
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });
    if (!order) {
      throw new NotFoundException(ORDER_NOT_FOUND);
    }
    return order;
  }

  private async findFilteredOrders(
    query: OrderListQueryDto,
  ): Promise<LoadedOrder[]> {
    const where = orderWhere(query);
    const orders = await this.prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
    });
    const paymentStatus = parseChoice(
      query.payment_status,
      'payment_status',
      DERIVED_PAYMENT_STATUSES,
      'Select a valid choice.',
    );
    if (!paymentStatus) {
      return orders;
    }
    return orders.filter(
      (order) => derivedPayment(order).paymentStatus === paymentStatus,
    );
  }

  private async nextOrderNumber(): Promise<string> {
    const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    const prefix = `ED-${stamp}-`;
    const last = await this.prisma.order.findFirst({
      where: { orderNumber: { startsWith: prefix } },
      orderBy: { orderNumber: 'desc' },
      select: { orderNumber: true },
    });
    let sequence = 1;
    if (last) {
      const parsed = Number(last.orderNumber.split('-').at(-1));
      sequence = Number.isFinite(parsed) ? parsed + 1 : 1;
    }
    return `${prefix}${String(sequence).padStart(4, '0')}`;
  }

  private async resolveCreateCustomer(body: OrderCreateDto): Promise<Customer> {
    if (body.customer) {
      return this.requireCustomer(body.customer, true);
    }
    const name = cleanPlainText(body.receiver_name ?? '', {
      field: 'receiver_name',
      maxLength: 150,
    });
    const phone = cleanPhone(body.receiver_phone ?? '', {
      field: 'receiver_phone',
      required: false,
    });
    if (!name || !phone) {
      fieldError(
        'customer',
        'Provide a customer id, or receiver_name and receiver_phone.',
      );
    }
    const location = canonicalReceiverLocation(
      body.receiver_city,
      body.receiver_township,
    );
    return this.upsertReceiver({
      name,
      phone,
      phone2: body.receiver_phone2,
      address: body.receiver_address,
      city: location.city,
      township: location.township,
    });
  }

  private async resolveUpdateCustomer(
    body: OrderUpdateDto,
    existing: LoadedOrder,
  ): Promise<Customer> {
    const hasReceiver = [
      body.receiver_name,
      body.receiver_phone,
      body.receiver_phone2,
      body.receiver_address,
      body.receiver_city,
      body.receiver_township,
    ].some((value) => value !== undefined);

    if (hasReceiver) {
      const name = cleanPlainText(body.receiver_name ?? '', {
        field: 'receiver_name',
        maxLength: 150,
      });
      const phone = cleanPhone(body.receiver_phone ?? '', {
        field: 'receiver_phone',
        required: false,
      });
      if (!name || !phone) {
        fieldError(
          'receiver_phone',
          'receiver_name and receiver_phone are required when updating receiver.',
        );
      }
      const location = canonicalReceiverLocation(
        body.receiver_city,
        body.receiver_township,
      );
      return this.upsertReceiver({
        name,
        phone,
        phone2: body.receiver_phone2,
        address: body.receiver_address,
        city: location.city,
        township: location.township,
      });
    }

    if (body.customer !== undefined) {
      const customer = await this.requireCustomer(body.customer, false);
      if (!customer.isActive && customer.id !== existing.customerId) {
        fieldError(
          'customer',
          'Inactive customers cannot be used for orders.',
        );
      }
      return customer;
    }

    return existing.customer;
  }

  private async upsertReceiver(input: {
    name: string;
    phone: string;
    phone2?: string;
    address?: string;
    city: string;
    township: string;
  }): Promise<Customer> {
    const phone2 = cleanPhone(input.phone2 ?? '', {
      field: 'receiver_phone2',
      required: false,
    });
    const address = cleanPlainText(input.address ?? '', {
      field: 'receiver_address',
      maxLength: 2000,
      allowNewlines: true,
    });
    const existing = await this.prisma.customer.findFirst({
      where: { phone: input.phone },
    });
    if (existing) {
      if (!existing.isActive) {
        fieldError(
          'receiver_phone',
          'Inactive receivers cannot be used for orders.',
        );
      }
      return this.prisma.customer.update({
        where: { id: existing.id },
        data: {
          name: input.name || existing.name,
          phone2: phone2 || existing.phone2,
          address: address || existing.address,
          city: input.city || existing.city,
          township: input.township || existing.township,
          updatedAt: new Date(),
        },
      });
    }
    const now = new Date();
    return this.prisma.customer.create({
      data: {
        name: input.name,
        phone: input.phone,
        phone2,
        address,
        city: input.city || DEFAULT_LOCATION,
        township: input.township || DEFAULT_LOCATION,
        note: '',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });
  }

  private async requireCustomer(
    customerId: number,
    mustBeActive: boolean,
  ): Promise<Customer> {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      fieldError('customer', 'Customer not found.');
    }
    if (mustBeActive && !customer.isActive) {
      fieldError('customer', 'Inactive customers cannot be used for orders.');
    }
    return customer;
  }

  private async requireActiveShop(
    shopId: number,
    mustBeActive: boolean,
  ): Promise<Shop> {
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) {
      fieldError('shop', 'Shop not found.');
    }
    if (mustBeActive && !shop.isActive) {
      fieldError('shop', 'Inactive shops cannot be used for orders.');
    }
    return shop;
  }

  private async prepareItems(
    items: OrderItemWriteDto[],
  ): Promise<PreparedItem[]> {
    if (!items.length) {
      fieldError('items', 'At least one order item is required.');
    }
    const prepared: PreparedItem[] = [];
    const seen = new Set<number>();
    for (const [index, item] of items.entries()) {
      const product = await this.prisma.product.findUnique({
        where: { id: item.product },
      });
      if (!product) {
        fieldError('items', 'Product not found.');
      }
      const quantity = parseMoneyField(item.quantity, 'quantity', {
        required: true,
      });
      if (moneyLte(quantity, 0)) {
        fieldError(
          'items',
          `Item ${index + 1} quantity must be greater than zero.`,
        );
      }
      if (!product.isActive) {
        fieldError('items', `Product ${product.sku} is inactive.`);
      }
      if (seen.has(item.product)) {
        fieldError(
          'items',
          `Product ${product.sku} is listed more than once.`,
        );
      }
      seen.add(item.product);
      const unitPrice = moneyString(product.price);
      prepared.push({
        productId: product.id,
        productName: product.name,
        quantity,
        unitPrice,
        subtotal: moneyString(mulMoney(unitPrice, quantity)),
      });
    }
    return prepared;
  }
}

function orderWhere(query: OrderListQueryDto): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { orderNumber: { contains: search } },
      { customer: { name: { contains: search } } },
      { customer: { phone: { contains: search } } },
      { customer: { phone2: { contains: search } } },
      { shop: { name: { contains: search } } },
      { note: { contains: search } },
    ];
  }

  const status = parseOrderStatus(query.status, 'status');
  const excludeStatus = parseOrderStatus(query.exclude_status, 'exclude_status');
  if (status) {
    where.status = status;
  } else if (excludeStatus) {
    where.status = { not: excludeStatus };
  }

  const paymentType = parseChoice(
    query.payment_type,
    'payment_type',
    ORDER_PAYMENT_TYPES,
    'Select a valid choice.',
  );
  if (paymentType) {
    where.paymentType = paymentType;
  }
  const channel = parseChoice(
    query.fulfillment_channel,
    'fulfillment_channel',
    FULFILLMENT_CHANNELS,
    'Select a valid choice.',
  );
  if (channel) {
    where.fulfillmentChannel = channel;
  }
  const customerId = parseOptionalInt(query.customer, 'customer');
  if (customerId) {
    where.customerId = customerId;
  }
  const shopId = parseOptionalInt(query.shop, 'shop');
  if (shopId) {
    where.shopId = shopId;
  }
  if (query.order_number?.trim()) {
    where.orderNumber = { contains: query.order_number.trim() };
  }
  const createdFrom = parseOptionalDateParam(query.created_from, 'created_from');
  const createdTo = parseOptionalDateParam(query.created_to, 'created_to');
  const createdAt = createdRange(createdFrom, createdTo);
  if (createdAt) {
    where.createdAt = createdAt;
  }
  return where;
}

function parseOrderStatus(
  value: unknown,
  field: string,
): string | undefined {
  if (value == null || value === '') {
    return undefined;
  }
  const text = asText(value).trim();
  if (
    text.length > 32 ||
    !text.replaceAll('_', '').match(/^[A-Za-z]+$/) ||
    !ORDER_STATUSES.includes(text.toLowerCase() as (typeof ORDER_STATUSES)[number])
  ) {
    fieldError(field, 'Invalid order status.');
  }
  return text.toLowerCase();
}

function createdRange(
  createdFrom: Date | null,
  createdTo: Date | null,
): Prisma.DateTimeFilter | undefined {
  if (!createdFrom && !createdTo) {
    return undefined;
  }
  const filter: Prisma.DateTimeFilter = {};
  if (createdFrom) {
    filter.gte = startOfUtcDay(createdFrom);
  }
  if (createdTo) {
    filter.lt = startOfNextUtcDay(createdTo);
  }
  return filter;
}

function derivedPayment(order: LoadedOrder): {
  totalPaid: string;
  remainingBalance: string;
  paymentStatus: DerivedPaymentStatus;
} {
  const totalPaid = order.payments
    .filter((payment) => payment.status === 'completed')
    .reduce((sum, payment) => addMoney(sum, payment.amount), money(0));
  const remaining = subMoney(order.totalAmount, totalPaid);
  let paymentStatus: DerivedPaymentStatus = 'paid';
  if (moneyLte(totalPaid, 0)) {
    paymentStatus = 'unpaid';
  } else if (moneyLt(totalPaid, order.totalAmount)) {
    paymentStatus = 'partial';
  }
  return {
    totalPaid: moneyString(totalPaid),
    remainingBalance: moneyString(remaining),
    paymentStatus,
  };
}

function serializeOrder(
  order: LoadedOrder,
  request: Request | undefined,
  detail: boolean,
) {
  const payment = derivedPayment(order);
  const payload = {
    id: serializeId(order.id),
    order_number: order.orderNumber,
    shop: order.shop
      ? {
          id: serializeId(order.shop.id),
          name: order.shop.name,
          phone: order.shop.phone,
          is_active: order.shop.isActive,
        }
      : null,
    customer: {
      id: serializeId(order.customer.id),
      name: order.customer.name,
      phone: order.customer.phone,
      phone2: order.customer.phone2,
      address: order.customer.address,
      city: order.customer.city,
      township: order.customer.township,
      is_active: order.customer.isActive,
    },
    pickup_date: serializeDateOnly(order.pickupDate),
    delivery_date: serializeDateOnly(order.deliveryDate),
    status: order.status,
    payment_type: order.paymentType,
    fulfillment_channel: order.fulfillmentChannel,
    items: order.items.map((item) => ({
      id: serializeId(item.id),
      product: serializeId(item.productId),
      product_name: item.productName,
      quantity: moneyString(item.quantity),
      unit_price: moneyString(item.unitPrice),
      subtotal: moneyString(item.subtotal),
    })),
    original_amount: moneyString(order.originalAmount),
    subtotal: moneyString(order.subtotal),
    discount_amount: moneyString(order.discountAmount),
    delivery_fee: moneyString(order.deliveryFee),
    total_amount: moneyString(order.totalAmount),
    other_receivable: moneyString(order.otherReceivable),
    other_payable: moneyString(order.otherPayable),
    cash_receive: moneyString(order.cashReceive),
    cash_received_from_royal: moneyString(order.cashReceivedFromRoyal),
    royal_amount: moneyString(order.royalAmount),
    royal_receive_date: serializeDateOnly(order.royalReceiveDate),
    royal_payment_status: order.royalPaymentStatus,
    royal_receive_amount: moneyString(order.royalReceiveAmount),
    cash_paid_at: serializeDateOnly(order.cashPaidAt),
    cash_paid_amount: moneyString(order.cashPaidAmount),
    total_paid: payment.totalPaid,
    remaining_balance: payment.remainingBalance,
    payment_status: payment.paymentStatus,
    note: order.note,
    parcel_photo: order.parcelPhoto
      ? publicMediaUrl(order.parcelPhoto, request)
      : null,
    created_at: serializeDateTime(order.createdAt),
    updated_at: serializeDateTime(order.updatedAt),
  };
  if (!detail) {
    return payload;
  }
  return {
    ...payload,
    payments: order.payments.map((item) => ({
      id: serializeId(item.id),
      amount: moneyString(item.amount),
      method: item.method,
      status: item.status,
      reference_number: item.referenceNumber,
      note: item.note,
      paid_at: serializeDateTime(item.paidAt),
      created_at: serializeDateTime(item.createdAt),
    })),
  };
}

function canonicalReceiverLocation(
  cityValue: string | undefined,
  townshipValue: string | undefined,
): { city: string; township: string } {
  const cityText =
    cleanPlainText(cityValue ?? '', {
      field: 'receiver_city',
      maxLength: 100,
    }) || DEFAULT_LOCATION;
  const townshipText =
    cleanPlainText(townshipValue ?? '', {
      field: 'receiver_township',
      maxLength: 100,
    }) || DEFAULT_LOCATION;
  const city = canonicalizeCity(cityText);
  if (!city) {
    fieldError('receiver_city', INVALID_CITY);
  }
  const township = canonicalizeTownship(city, townshipText);
  if (!township) {
    fieldError('receiver_township', INVALID_TOWNSHIP);
  }
  return { city, township };
}

function ensureDeliveryDate(
  channel: string,
  deliveryDate: Date | null,
): void {
  if (channel === 'delivery' && deliveryDate == null) {
    fieldError('delivery_date', DELIVERY_DATE_REQUIRED);
  }
}

function ensureLinkedShopActive(order: LoadedOrder): void {
  if (order.shop && !order.shop.isActive) {
    fieldError('shop', 'Orders linked to inactive shops cannot be updated.');
  }
}

function applyStatusTransition(current: string, next: string): void {
  if (current === next) {
    return;
  }
  if (!ORDER_STATUSES.includes(next as (typeof ORDER_STATUSES)[number])) {
    fieldError('status', `Invalid status: ${next}.`);
  }
  if (current === 'completed' && next === 'cancelled') {
    throw new ConflictError('Completed orders cannot be cancelled.');
  }
}

function totalsFromItems(
  items: PreparedItem[],
  discountAmount: unknown,
  deliveryFee: unknown,
) {
  const discount = parseMoneyField(discountAmount ?? '0', 'discount_amount');
  const fee = parseMoneyField(deliveryFee ?? '0', 'delivery_fee');
  if (moneyLt(discount, 0)) {
    fieldError('discount_amount', 'Discount cannot be negative.');
  }
  if (moneyLt(fee, 0)) {
    fieldError('delivery_fee', 'Delivery fee cannot be negative.');
  }
  const subtotal = items.reduce(
    (sum, item) => addMoney(sum, item.subtotal),
    money(0),
  );
  if (moneyGt(discount, subtotal)) {
    fieldError('discount_amount', 'Discount cannot exceed the order subtotal.');
  }
  const total = addMoney(subMoney(subtotal, discount), fee);
  return {
    originalAmount: moneyString(subtotal),
    subtotal: moneyString(subtotal),
    discountAmount: discount,
    deliveryFee: fee,
    totalAmount: moneyString(total),
  };
}

function totalsFromCod(
  originalAmount: unknown,
  deliveryFee: unknown,
  totalAmount: unknown,
  discountAmount: unknown,
) {
  const original = parseMoneyField(originalAmount ?? '0', 'original_amount');
  const fee = parseMoneyField(deliveryFee ?? '0', 'delivery_fee');
  const discount = parseMoneyField(discountAmount ?? '0', 'discount_amount');
  if (moneyLt(fee, 0)) {
    fieldError('delivery_fee', 'Delivery fee cannot be negative.');
  }
  if (moneyLt(discount, 0)) {
    fieldError('discount_amount', 'Discount cannot be negative.');
  }
  const total =
    totalAmount == null || totalAmount === ''
      ? moneyString(addMoney(subMoney(original, discount), fee))
      : parseMoneyField(totalAmount, 'total_amount');
  return {
    originalAmount: original,
    subtotal: original,
    discountAmount: discount,
    deliveryFee: fee,
    totalAmount: total,
  };
}

function applySettlement(
  data: Prisma.OrderUncheckedUpdateInput,
  body: OrderUpdateDto,
): void {
  if (body.other_receivable !== undefined) {
    data.otherReceivable = parseMoneyField(
      body.other_receivable,
      'other_receivable',
    );
  }
  if (body.other_payable !== undefined) {
    data.otherPayable = parseMoneyField(body.other_payable, 'other_payable');
  }
  if (body.cash_receive !== undefined) {
    data.cashReceive = parseMoneyField(body.cash_receive, 'cash_receive');
  }
  if (body.cash_received_from_royal !== undefined) {
    data.cashReceivedFromRoyal = parseMoneyField(
      body.cash_received_from_royal,
      'cash_received_from_royal',
    );
  }
  if (body.royal_amount !== undefined) {
    data.royalAmount = parseMoneyField(body.royal_amount, 'royal_amount');
  }
  if (body.royal_receive_date !== undefined) {
    data.royalReceiveDate = parseDateOnly(
      body.royal_receive_date,
      'royal_receive_date',
    );
  }
  if (body.royal_payment_status !== undefined) {
    data.royalPaymentStatus = cleanPlainText(body.royal_payment_status, {
      field: 'royal_payment_status',
      maxLength: 30,
    });
  }
  if (body.royal_receive_amount !== undefined) {
    data.royalReceiveAmount = parseMoneyField(
      body.royal_receive_amount,
      'royal_receive_amount',
    );
  }
  if (body.cash_paid_at !== undefined) {
    data.cashPaidAt = parseDateOnly(body.cash_paid_at, 'cash_paid_at');
  }
  if (body.cash_paid_amount !== undefined) {
    data.cashPaidAmount = parseMoneyField(
      body.cash_paid_amount,
      'cash_paid_amount',
    );
  }
}

function isUniqueOrderNumber(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

async function removeMediaFile(relativePath: string): Promise<void> {
  try {
    await unlink(resolve(mediaRoot(), relativePath));
  } catch {
    // Missing files should not block clearing the order photo.
  }
}

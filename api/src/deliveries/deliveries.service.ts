import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  Customer,
  Delivery,
  DeliveryPayment,
  Order,
  Prisma,
} from '../generated/prisma/client.js';
import { parseResourceId, serializeId } from '../common/catalog.js';
import {
  parseDateTime,
  parseOptionalDateParam,
  serializeDateTime,
  startOfNextUtcDay,
  startOfUtcDay,
} from '../common/dates.js';
import { ConflictError } from '../common/errors.js';
import {
  addMoney,
  money,
  moneyGt,
  moneyLt,
  moneyLte,
  moneyString,
  parseMoneyField,
  subMoney,
} from '../common/money.js';
import { paginatedResult, resolvePagination } from '../common/pagination.js';
import {
  cleanCode,
  cleanPhone,
  cleanPlainText,
  cleanSearch,
  fieldError,
} from '../common/plain-text.js';
import { parseChoice, parseOptionalInt } from '../common/query.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ALLOWED_TRANSITIONS,
  CANCELABLE_STATUSES,
  CREATE_STATUSES,
  DELIVERY_PAYMENT_METHODS,
  DELIVERY_PAYMENT_STATUSES,
  DELIVERY_PROVIDERS,
  DELIVERY_STATUSES,
  DERIVED_PAYMENT_STATUSES,
  EDITABLE_STATUSES,
} from './constants.js';
import type {
  DeliveryCreateDto,
  DeliveryListQueryDto,
  DeliveryPaymentListQueryDto,
  DeliveryPaymentWriteDto,
  DeliveryUpdateDto,
} from './dto.js';

const DELIVERY_NOT_FOUND = 'Delivery not found.';
const DELIVERY_PAYMENT_NOT_FOUND = 'Delivery payment not found.';

const deliveryInclude = {
  order: { include: { customer: true } },
  payments: { orderBy: { createdAt: 'desc' as const } },
} satisfies Prisma.DeliveryInclude;

type LoadedDelivery = Delivery & {
  order: Order & { customer: Customer };
  payments: DeliveryPayment[];
};

type LoadedDeliveryPayment = DeliveryPayment & {
  delivery: Delivery & { order: Order };
};

@Injectable()
export class DeliveriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: DeliveryListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const deliveries = await this.findFiltered(query);
    return paginatedResult(
      deliveries.slice(skip, skip + pageSize).map((row) => serializeDelivery(row, false)),
      deliveries.length,
      page,
      pageSize,
    );
  }

  async get(deliveryId: string) {
    return serializeDelivery(await this.requireDelivery(deliveryId), true);
  }

  async create(body: DeliveryCreateDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: body.order },
    });
    if (!order) {
      fieldError('order', 'Order not found.');
    }
    if (order.status === 'cancelled') {
      throw new ConflictError(
        'Deliveries cannot be changed for a cancelled order.',
      );
    }
    const existing = await this.prisma.delivery.findUnique({
      where: { orderId: order.id },
    });
    if (existing) {
      throw new ConflictError('This order already has a delivery.');
    }

    const providerCharge = parseMoneyField(
      body.provider_charge ?? '0',
      'provider_charge',
    );
    if (moneyLt(providerCharge, 0)) {
      fieldError('provider_charge', 'Provider charge cannot be negative.');
    }
    const status = body.status ?? 'pending';
    if (!CREATE_STATUSES.has(status)) {
      throw new ConflictError(
        'New deliveries can only start as pending or assigned.',
      );
    }

    const now = new Date();
    const delivery = await this.prisma.delivery.create({
      data: {
        orderId: order.id,
        provider: body.provider,
        trackingNumber: cleanCode(body.tracking_number ?? '', {
          field: 'tracking_number',
          maxLength: 100,
        }),
        riderName: cleanPlainText(body.rider_name ?? '', {
          field: 'rider_name',
          maxLength: 150,
        }),
        riderPhone: cleanPhone(body.rider_phone ?? '', {
          field: 'rider_phone',
          required: false,
        }),
        providerCharge,
        status,
        note: cleanPlainText(body.note ?? '', {
          field: 'note',
          maxLength: 2000,
          allowNewlines: true,
        }),
        assignedAt: status === 'assigned' ? now : null,
        createdAt: now,
        updatedAt: now,
      },
      include: deliveryInclude,
    });
    return serializeDelivery(delivery, true);
  }

  async update(deliveryId: string, body: DeliveryUpdateDto) {
    const delivery = await this.requireDelivery(deliveryId);
    const wantsEdit = [
      body.provider,
      body.tracking_number,
      body.rider_name,
      body.rider_phone,
      body.provider_charge,
      body.note,
    ].some((value) => value !== undefined);

    if (wantsEdit) {
      if (!EDITABLE_STATUSES.has(delivery.status)) {
        throw new ConflictError(
          'Delivery assignment, rider, tracking, and provider charge can only be changed before the delivery is closed.',
        );
      }
      if (delivery.order.status === 'cancelled') {
        throw new ConflictError(
          'Deliveries cannot be changed for a cancelled order.',
        );
      }
    }

    const data: Prisma.DeliveryUncheckedUpdateInput = {
      updatedAt: new Date(),
    };
    if (body.provider !== undefined) {
      data.provider = body.provider;
    }
    if (body.tracking_number !== undefined) {
      data.trackingNumber = cleanCode(body.tracking_number, {
        field: 'tracking_number',
        maxLength: 100,
      });
    }
    if (body.rider_name !== undefined) {
      data.riderName = cleanPlainText(body.rider_name, {
        field: 'rider_name',
        maxLength: 150,
      });
    }
    if (body.rider_phone !== undefined) {
      data.riderPhone = cleanPhone(body.rider_phone, {
        field: 'rider_phone',
        required: false,
      });
    }
    if (body.note !== undefined) {
      data.note = cleanPlainText(body.note, {
        field: 'note',
        maxLength: 2000,
        allowNewlines: true,
      });
    }
    if (body.provider_charge !== undefined) {
      const charge = parseMoneyField(body.provider_charge, 'provider_charge');
      if (moneyLt(charge, 0)) {
        fieldError('provider_charge', 'Provider charge cannot be negative.');
      }
      const paid = derivedPayment(delivery).totalPaid;
      if (moneyLt(charge, paid)) {
        throw new ConflictError(
          'Provider charge cannot be lower than completed provider payments already recorded.',
        );
      }
      data.providerCharge = charge;
    }

    let nextStatus = body.status;
    const tracking =
      (data.trackingNumber as string | undefined) ?? delivery.trackingNumber;
    const rider = (data.riderName as string | undefined) ?? delivery.riderName;
    if (
      nextStatus === undefined &&
      delivery.status === 'pending' &&
      (rider || tracking)
    ) {
      nextStatus = 'assigned';
    }

    if (nextStatus) {
      Object.assign(data, transitionData(delivery, nextStatus));
    }

    const updated = await this.prisma.delivery.update({
      where: { id: delivery.id },
      data,
      include: deliveryInclude,
    });
    return serializeDelivery(updated, true);
  }

  async changeStatus(deliveryId: string, status: string) {
    const delivery = await this.requireDelivery(deliveryId);
    const updated = await this.prisma.delivery.update({
      where: { id: delivery.id },
      data: transitionData(delivery, status),
      include: deliveryInclude,
    });
    return serializeDelivery(updated, true);
  }

  async cancel(deliveryId: string) {
    const delivery = await this.requireDelivery(deliveryId);
    if (!CANCELABLE_STATUSES.has(delivery.status)) {
      throw new ConflictError(
        'Deliveries can only be cancelled from pending, assigned, picked up, in transit, or failed.',
      );
    }
    return this.changeStatus(deliveryId, 'cancelled');
  }

  async listPayments(query: DeliveryPaymentListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const where = paymentWhere(query);
    const [count, payments] = await this.prisma.$transaction([
      this.prisma.deliveryPayment.count({ where }),
      this.prisma.deliveryPayment.findMany({
        where,
        include: { delivery: { include: { order: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ]);
    return paginatedResult(
      payments.map(serializeDeliveryPayment),
      count,
      page,
      pageSize,
    );
  }

  async getPayment(paymentId: string) {
    const id = parseResourceId(paymentId, DELIVERY_PAYMENT_NOT_FOUND);
    const payment = await this.prisma.deliveryPayment.findUnique({
      where: { id },
      include: { delivery: { include: { order: true } } },
    });
    if (!payment) {
      throw new NotFoundException(DELIVERY_PAYMENT_NOT_FOUND);
    }
    return serializeDeliveryPayment(payment);
  }

  async listPaymentsForDelivery(
    deliveryId: string,
    query: DeliveryPaymentListQueryDto,
  ) {
    const delivery = await this.requireDelivery(deliveryId);
    return this.listPayments({ ...query, delivery: String(delivery.id) });
  }

  async createPayment(deliveryId: string, body: DeliveryPaymentWriteDto) {
    const delivery = await this.requireDelivery(deliveryId);
    if (delivery.status === 'cancelled') {
      throw new ConflictError(
        'Provider payments cannot be recorded for a cancelled delivery.',
      );
    }
    if (delivery.status === 'returned') {
      throw new ConflictError(
        'Provider payments cannot be recorded for a returned delivery.',
      );
    }

    const amount = parseMoneyField(body.amount, 'amount', { required: true });
    if (moneyLte(amount, 0)) {
      fieldError('amount', 'Amount must be greater than zero.');
    }
    const status = body.status ?? 'completed';
    const remaining = derivedPayment(delivery).remainingCharge;
    if (
      (status === 'pending' || status === 'completed') &&
      moneyGt(amount, remaining)
    ) {
      throw new ConflictError(
        'Payment amount exceeds the remaining provider charge.',
      );
    }

    const now = new Date();
    const paidAt =
      status === 'completed' && (body.paid_at == null || body.paid_at === '')
        ? now
        : parseDateTime(body.paid_at, 'paid_at');

    const payment = await this.prisma.deliveryPayment.create({
      data: {
        deliveryId: delivery.id,
        amount,
        method: body.method,
        status,
        referenceNumber: cleanCode(body.reference_number ?? '', {
          field: 'reference_number',
          maxLength: 100,
        }),
        note: cleanPlainText(body.note ?? '', {
          field: 'note',
          maxLength: 2000,
          allowNewlines: true,
        }),
        paidAt,
        createdAt: now,
      },
      include: { delivery: { include: { order: true } } },
    });
    return serializeDeliveryPayment(payment);
  }

  private async findFiltered(
    query: DeliveryListQueryDto,
  ): Promise<LoadedDelivery[]> {
    const where = deliveryWhere(query);
    const deliveries = await this.prisma.delivery.findMany({
      where,
      include: deliveryInclude,
      orderBy: { createdAt: 'desc' },
    });
    const paymentStatus = parseChoice(
      query.payment_status,
      'payment_status',
      DERIVED_PAYMENT_STATUSES,
      'Select a valid choice.',
    );
    if (!paymentStatus) {
      return deliveries;
    }
    return deliveries.filter(
      (delivery) => derivedPayment(delivery).paymentStatus === paymentStatus,
    );
  }

  private async requireDelivery(deliveryId: string): Promise<LoadedDelivery> {
    const id = parseResourceId(deliveryId, DELIVERY_NOT_FOUND);
    const delivery = await this.prisma.delivery.findUnique({
      where: { id },
      include: deliveryInclude,
    });
    if (!delivery) {
      throw new NotFoundException(DELIVERY_NOT_FOUND);
    }
    return delivery;
  }
}

function deliveryWhere(query: DeliveryListQueryDto): Prisma.DeliveryWhereInput {
  const where: Prisma.DeliveryWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { trackingNumber: { contains: search } },
      { riderName: { contains: search } },
      { riderPhone: { contains: search } },
      { note: { contains: search } },
      { order: { orderNumber: { contains: search } } },
      { order: { customer: { name: { contains: search } } } },
      { order: { customer: { phone: { contains: search } } } },
    ];
  }
  const status = parseChoice(
    query.status,
    'status',
    DELIVERY_STATUSES,
    'Select a valid choice.',
  );
  if (status) {
    where.status = status;
  }
  const provider = parseChoice(
    query.provider,
    'provider',
    DELIVERY_PROVIDERS,
    'Select a valid choice.',
  );
  if (provider) {
    where.provider = provider;
  }
  const orderId = parseOptionalInt(query.order, 'order');
  if (orderId) {
    where.orderId = orderId;
  }
  if (query.tracking_number?.trim()) {
    where.trackingNumber = { contains: query.tracking_number.trim() };
  }
  const createdFrom = parseOptionalDateParam(query.created_from, 'created_from');
  const createdTo = parseOptionalDateParam(query.created_to, 'created_to');
  if (createdFrom || createdTo) {
    where.createdAt = {
      ...(createdFrom ? { gte: startOfUtcDay(createdFrom) } : {}),
      ...(createdTo ? { lt: startOfNextUtcDay(createdTo) } : {}),
    };
  }
  return where;
}

function paymentWhere(
  query: DeliveryPaymentListQueryDto,
): Prisma.DeliveryPaymentWhereInput {
  const where: Prisma.DeliveryPaymentWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { referenceNumber: { contains: search } },
      { note: { contains: search } },
      { delivery: { order: { orderNumber: { contains: search } } } },
      { delivery: { trackingNumber: { contains: search } } },
      { delivery: { order: { customer: { name: { contains: search } } } } },
    ];
  }
  const deliveryId = parseOptionalInt(query.delivery, 'delivery');
  if (deliveryId) {
    where.deliveryId = deliveryId;
  }
  const method = parseChoice(
    query.method,
    'method',
    DELIVERY_PAYMENT_METHODS,
    'Select a valid choice.',
  );
  if (method) {
    where.method = method;
  }
  const status = parseChoice(
    query.status,
    'status',
    DELIVERY_PAYMENT_STATUSES,
    'Select a valid choice.',
  );
  if (status) {
    where.status = status;
  }
  if (query.reference_number?.trim()) {
    where.referenceNumber = { contains: query.reference_number.trim() };
  }
  return where;
}

function derivedPayment(delivery: LoadedDelivery) {
  const totalPaid = delivery.payments
    .filter((payment) => payment.status === 'completed')
    .reduce((sum, payment) => addMoney(sum, payment.amount), money(0));
  const remaining = subMoney(delivery.providerCharge, totalPaid);
  let paymentStatus: 'unpaid' | 'partial' | 'paid' = 'paid';
  if (moneyLte(totalPaid, 0)) {
    paymentStatus = 'unpaid';
  } else if (moneyLt(totalPaid, delivery.providerCharge)) {
    paymentStatus = 'partial';
  }
  return {
    totalPaid: moneyString(totalPaid),
    remainingCharge: moneyString(remaining),
    paymentStatus,
  };
}

function serializeDelivery(delivery: LoadedDelivery, detail: boolean) {
  const payment = derivedPayment(delivery);
  const payload = {
    id: serializeId(delivery.id),
    order: serializeId(delivery.orderId),
    order_number: delivery.order.orderNumber,
    order_status: delivery.order.status,
    customer_name: delivery.order.customer.name,
    customer_phone: delivery.order.customer.phone,
    provider: delivery.provider,
    tracking_number: delivery.trackingNumber,
    rider_name: delivery.riderName,
    rider_phone: delivery.riderPhone,
    provider_charge: moneyString(delivery.providerCharge),
    total_paid: payment.totalPaid,
    remaining_charge: payment.remainingCharge,
    payment_status: payment.paymentStatus,
    status: delivery.status,
    note: delivery.note,
    assigned_at: serializeDateTime(delivery.assignedAt),
    delivered_at: serializeDateTime(delivery.deliveredAt),
    created_at: serializeDateTime(delivery.createdAt),
    updated_at: serializeDateTime(delivery.updatedAt),
  };
  if (!detail) {
    return payload;
  }
  return {
    ...payload,
    payments: delivery.payments.map((item) =>
      serializeDeliveryPayment({
        ...item,
        delivery: { ...delivery, order: delivery.order },
      }),
    ),
  };
}

function serializeDeliveryPayment(payment: LoadedDeliveryPayment) {
  return {
    id: serializeId(payment.id),
    delivery: serializeId(payment.deliveryId),
    order: serializeId(payment.delivery.orderId),
    order_number: payment.delivery.order.orderNumber,
    provider: payment.delivery.provider,
    amount: moneyString(payment.amount),
    method: payment.method,
    status: payment.status,
    reference_number: payment.referenceNumber,
    note: payment.note,
    paid_at: serializeDateTime(payment.paidAt),
    created_at: serializeDateTime(payment.createdAt),
  };
}

function transitionData(
  delivery: LoadedDelivery,
  nextStatus: string,
): Prisma.DeliveryUncheckedUpdateInput {
  if (nextStatus === delivery.status) {
    return { updatedAt: new Date() };
  }
  const allowed = ALLOWED_TRANSITIONS[delivery.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new ConflictError(
      `Cannot change delivery status from ${delivery.status} to ${nextStatus}.`,
    );
  }
  if (nextStatus !== 'cancelled' && delivery.order.status === 'cancelled') {
    throw new ConflictError(
      'Deliveries cannot be changed for a cancelled order.',
    );
  }
  const now = new Date();
  return {
    status: nextStatus,
    updatedAt: now,
    assignedAt:
      nextStatus === 'assigned' && delivery.assignedAt == null
        ? now
        : delivery.assignedAt,
    deliveredAt: nextStatus === 'delivered' ? now : delivery.deliveredAt,
  };
}

import { Injectable, NotFoundException } from '@nestjs/common';
import type { Payment, Prisma } from '../generated/prisma/client.js';
import { parseResourceId, serializeId } from '../common/catalog.js';
import { parseDateTime, serializeDateTime } from '../common/dates.js';
import { ConflictError } from '../common/errors.js';
import {
  addMoney,
  money,
  moneyGt,
  moneyLte,
  moneyString,
  parseMoneyField,
  subMoney,
} from '../common/money.js';
import { paginatedResult, resolvePagination } from '../common/pagination.js';
import {
  cleanCode,
  cleanPlainText,
  cleanSearch,
  fieldError,
} from '../common/plain-text.js';
import { parseChoice, parseOptionalInt } from '../common/query.js';
import { OrdersService } from '../orders/orders.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PAYMENT_METHODS, PAYMENT_STATUSES } from './constants.js';
import type { PaymentListQueryDto, PaymentWriteDto } from './dto.js';

const PAYMENT_NOT_FOUND = 'Payment not found.';

type LoadedPayment = Payment & {
  order: { orderNumber: string };
};

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

  async list(query: PaymentListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const where = paymentWhere(query);
    const [count, payments] = await this.prisma.$transaction([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({
        where,
        include: { order: { select: { orderNumber: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ]);
    return paginatedResult(
      payments.map(serializePayment),
      count,
      page,
      pageSize,
    );
  }

  async get(paymentId: string) {
    const id = parseResourceId(paymentId, PAYMENT_NOT_FOUND);
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: { order: { select: { orderNumber: true } } },
    });
    if (!payment) {
      throw new NotFoundException(PAYMENT_NOT_FOUND);
    }
    return serializePayment(payment);
  }

  async listForOrder(orderId: string, query: PaymentListQueryDto) {
    const order = await this.orders.requireOrder(orderId);
    return this.list({
      page: query.page,
      page_size: query.page_size,
      search: query.search,
      order: String(order.id),
      method: query.method,
      status: query.status,
      reference_number: query.reference_number,
    });
  }

  async createForOrder(orderId: string, body: PaymentWriteDto) {
    const amount = parseMoneyField(body.amount, 'amount', { required: true });
    if (moneyLte(amount, 0)) {
      fieldError('amount', 'Amount must be greater than zero.');
    }

    const status = body.status ?? 'completed';
    const now = new Date();
    const paidAt =
      status === 'completed' && (body.paid_at == null || body.paid_at === '')
        ? now
        : parseDateTime(body.paid_at, 'paid_at');
    const referenceNumber = cleanCode(body.reference_number ?? '', {
      field: 'reference_number',
      maxLength: 100,
    });
    const note = cleanPlainText(body.note ?? '', {
      field: 'note',
      maxLength: 2000,
      allowNewlines: true,
    });

    const payment = await this.prisma.$transaction(async (tx) => {
      const id = parseResourceId(orderId, 'Order not found.');
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id },
        include: { payments: true },
      });
      if (!order) {
        throw new NotFoundException('Order not found.');
      }
      if (order.status === 'cancelled') {
        throw new ConflictError(
          'Payments cannot be recorded for a cancelled order.',
        );
      }

      const paidTotal = order.payments
        .filter((item) => item.status === 'completed')
        .reduce((sum, item) => addMoney(sum, item.amount), money(0));
      const remaining = subMoney(order.totalAmount, paidTotal);
      if (
        (status === 'pending' || status === 'completed') &&
        moneyGt(amount, remaining)
      ) {
        throw new ConflictError(
          'Payment amount exceeds the remaining balance.',
        );
      }

      return tx.payment.create({
        data: {
          orderId: order.id,
          amount,
          method: body.method,
          status,
          referenceNumber,
          note,
          paidAt,
          createdAt: now,
        },
        include: { order: { select: { orderNumber: true } } },
      });
    });
    return serializePayment(payment);
  }
}

function paymentWhere(query: PaymentListQueryDto): Prisma.PaymentWhereInput {
  const where: Prisma.PaymentWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { referenceNumber: { contains: search } },
      { note: { contains: search } },
      { order: { orderNumber: { contains: search } } },
      { order: { customer: { name: { contains: search } } } },
    ];
  }
  const orderId = parseOptionalInt(query.order, 'order');
  if (orderId) {
    where.orderId = orderId;
  }
  const method = parseChoice(
    query.method,
    'method',
    PAYMENT_METHODS,
    'Select a valid choice.',
  );
  if (method) {
    where.method = method;
  }
  const status = parseChoice(
    query.status,
    'status',
    PAYMENT_STATUSES,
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

export function serializePayment(payment: LoadedPayment) {
  return {
    id: serializeId(payment.id),
    order: serializeId(payment.orderId),
    order_number: payment.order.orderNumber,
    amount: moneyString(payment.amount),
    method: payment.method,
    status: payment.status,
    reference_number: payment.referenceNumber,
    note: payment.note,
    paid_at: serializeDateTime(payment.paidAt),
    created_at: serializeDateTime(payment.createdAt),
  };
}

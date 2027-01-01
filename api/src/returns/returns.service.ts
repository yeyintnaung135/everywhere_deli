import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  Customer,
  Order,
  OrderItem,
  Prisma,
  Refund,
  ReturnItem,
  ReturnRequest,
} from '../generated/prisma/client.js';
import { parseResourceId, serializeId } from '../common/catalog.js';
import { parseDateTime, serializeDateTime } from '../common/dates.js';
import { ConflictError } from '../common/errors.js';
import {
  addMoney,
  money,
  moneyGt,
  moneyLte,
  moneyString,
  mulMoney,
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
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ALLOWED_TRANSITIONS,
  OPEN_STATUSES,
  QUANTITY_RESERVED_STATUSES,
  REFUND_METHODS,
  REFUND_STATUSES,
  RETURN_STATUSES,
  RETURNABLE_ORDER_STATUSES,
} from './constants.js';
import type {
  RefundListQueryDto,
  RefundWriteDto,
  ReturnCreateDto,
  ReturnItemWriteDto,
  ReturnListQueryDto,
  ReturnUpdateDto,
} from './dto.js';

const RETURN_NOT_FOUND = 'Return request not found.';
const REFUND_NOT_FOUND = 'Refund not found.';

const returnInclude = {
  order: { include: { customer: true } },
  items: { include: { orderItem: true } },
  refunds: {
    include: { returnRequest: { include: { order: true } } },
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.ReturnRequestInclude;

type LoadedReturn = ReturnRequest & {
  order: Order & { customer: Customer };
  items: Array<ReturnItem & { orderItem: OrderItem }>;
  refunds: Array<Refund & { returnRequest: ReturnRequest & { order: Order } }>;
};

type LoadedRefund = Refund & {
  returnRequest: ReturnRequest & { order: Order };
};

@Injectable()
export class ReturnsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ReturnListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const where = returnWhere(query);
    const [count, rows] = await this.prisma.$transaction([
      this.prisma.returnRequest.count({ where }),
      this.prisma.returnRequest.findMany({
        where,
        include: returnInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ]);
    return paginatedResult(
      rows.map((row) => serializeReturn(row, false)),
      count,
      page,
      pageSize,
    );
  }

  async get(returnId: string) {
    return serializeReturn(await this.requireReturn(returnId), true);
  }

  async create(body: ReturnCreateDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: body.order },
    });
    if (!order) {
      fieldError('order', 'Order not found.');
    }
    assertOrderReturnable(order.status);
    const items = await this.validateItems(order.id, body.items);
    const reason = cleanPlainText(body.reason, {
      field: 'reason',
      maxLength: 2000,
      required: true,
      allowNewlines: true,
    });
    const now = new Date();
    const created = await this.prisma.returnRequest.create({
      data: {
        orderId: order.id,
        reason,
        status: 'requested',
        createdAt: now,
        updatedAt: now,
        items: {
          create: items.map((item) => ({
            orderItemId: item.orderItemId,
            quantity: item.quantity,
          })),
        },
      },
      include: returnInclude,
    });
    return serializeReturn(created, true);
  }

  async update(returnId: string, body: ReturnUpdateDto) {
    const current = await this.requireReturn(returnId);
    if (current.status !== 'requested') {
      throw new ConflictError('Only requested returns can be updated.');
    }
    const data: Prisma.ReturnRequestUncheckedUpdateInput = {
      updatedAt: new Date(),
    };
    if (body.reason !== undefined) {
      data.reason = cleanPlainText(body.reason, {
        field: 'reason',
        maxLength: 2000,
        required: true,
        allowNewlines: true,
      });
    }
    if (body.items) {
      if (!body.items.length) {
        fieldError('items', 'At least one return item is required.');
      }
      const items = await this.validateItems(
        current.orderId,
        body.items,
        current.id,
      );
      await this.prisma.$transaction(async (tx) => {
        await tx.returnItem.deleteMany({
          where: { returnRequestId: current.id },
        });
        await tx.returnItem.createMany({
          data: items.map((item) => ({
            returnRequestId: current.id,
            orderItemId: item.orderItemId,
            quantity: item.quantity,
          })),
        });
        await tx.returnRequest.update({
          where: { id: current.id },
          data,
        });
      });
    } else {
      await this.prisma.returnRequest.update({
        where: { id: current.id },
        data,
      });
    }
    return serializeReturn(await this.requireReturn(returnId), true);
  }

  async changeStatus(returnId: string, status: string) {
    if (status === 'refunded') {
      throw new ConflictError(
        'Mark returns as refunded by recording a refund, not by changing status directly.',
      );
    }
    const current = await this.requireReturn(returnId);
    applyTransition(current.status, status);
    await this.prisma.returnRequest.update({
      where: { id: current.id },
      data: { status, updatedAt: new Date() },
    });
    return serializeReturn(await this.requireReturn(returnId), true);
  }

  async reject(returnId: string) {
    return this.changeStatus(returnId, 'rejected');
  }

  async listRefunds(query: RefundListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const where = refundWhere(query);
    const [count, rows] = await this.prisma.$transaction([
      this.prisma.refund.count({ where }),
      this.prisma.refund.findMany({
        where,
        include: { returnRequest: { include: { order: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ]);
    return paginatedResult(rows.map(serializeRefund), count, page, pageSize);
  }

  async getRefund(refundId: string) {
    const id = parseResourceId(refundId, REFUND_NOT_FOUND);
    const refund = await this.prisma.refund.findUnique({
      where: { id },
      include: { returnRequest: { include: { order: true } } },
    });
    if (!refund) {
      throw new NotFoundException(REFUND_NOT_FOUND);
    }
    return serializeRefund(refund);
  }

  async listRefundsForReturn(returnId: string, query: RefundListQueryDto) {
    const current = await this.requireReturn(returnId);
    return this.listRefunds({
      ...query,
      return_request: String(current.id),
    });
  }

  async createRefund(returnId: string, body: RefundWriteDto) {
    const current = await this.requireReturn(returnId);
    if (current.status !== 'received') {
      throw new ConflictError('Refunds can only be recorded for received returns.');
    }
    const amount = parseMoneyField(body.amount, 'amount', { required: true });
    if (moneyLte(amount, 0)) {
      fieldError('amount', 'Amount must be greater than zero.');
    }
    const status = body.status ?? 'completed';
    const maxRefundable = subMoney(
      returnItemsValue(current),
      completedRefundAmount(current),
    );
    if (
      (status === 'pending' || status === 'completed') &&
      moneyGt(amount, maxRefundable)
    ) {
      throw new ConflictError(
        'Refund amount exceeds the remaining refundable return value.',
      );
    }

    const now = new Date();
    const refundedAt =
      status === 'completed' &&
      (body.refunded_at == null || body.refunded_at === '')
        ? now
        : parseDateTime(body.refunded_at, 'refunded_at');

    const refund = await this.prisma.$transaction(async (tx) => {
      const created = await tx.refund.create({
        data: {
          returnRequestId: current.id,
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
          refundedAt,
          createdAt: now,
        },
        include: { returnRequest: { include: { order: true } } },
      });
      if (status === 'completed') {
        await tx.returnRequest.update({
          where: { id: current.id },
          data: { status: 'refunded', updatedAt: now },
        });
      }
      return created;
    });
    return serializeRefund(refund);
  }

  private async requireReturn(returnId: string): Promise<LoadedReturn> {
    const id = parseResourceId(returnId, RETURN_NOT_FOUND);
    const row = await this.prisma.returnRequest.findUnique({
      where: { id },
      include: returnInclude,
    });
    if (!row) {
      throw new NotFoundException(RETURN_NOT_FOUND);
    }
    return row;
  }

  private async validateItems(
    orderId: bigint,
    items: ReturnItemWriteDto[],
    excludeReturnId?: bigint,
  ) {
    if (!items.length) {
      fieldError('items', 'At least one return item is required.');
    }
    const seen = new Set<number>();
    const normalized: Array<{ orderItemId: bigint; quantity: string }> = [];
    for (const item of items) {
      const orderItem = await this.prisma.orderItem.findUnique({
        where: { id: item.order_item },
      });
      if (!orderItem) {
        fieldError('items', 'Order item not found.');
      }
      if (orderItem.orderId !== orderId) {
        fieldError('items', 'Order item does not belong to this order.');
      }
      if (seen.has(item.order_item)) {
        fieldError('items', 'Duplicate order item in return request.');
      }
      seen.add(item.order_item);
      const quantity = parseMoneyField(item.quantity, 'quantity', {
        required: true,
      });
      if (moneyLte(quantity, 0)) {
        fieldError('quantity', 'Quantity must be greater than zero.');
      }

      const open = await this.prisma.returnItem.findFirst({
        where: {
          orderItemId: orderItem.id,
          returnRequest: {
            status: { in: [...OPEN_STATUSES] },
            ...(excludeReturnId ? { id: { not: excludeReturnId } } : {}),
          },
        },
      });
      if (open) {
        throw new ConflictError(
          'An open return already exists for this order item.',
        );
      }

      const reserved = await this.prisma.returnItem.aggregate({
        where: {
          orderItemId: orderItem.id,
          returnRequest: {
            status: { in: [...QUANTITY_RESERVED_STATUSES] },
            ...(excludeReturnId ? { id: { not: excludeReturnId } } : {}),
          },
        },
        _sum: { quantity: true },
      });
      const remaining = subMoney(orderItem.quantity, reserved._sum.quantity ?? 0);
      if (moneyGt(quantity, remaining)) {
        throw new ConflictError(
          'Returned quantity cannot exceed the remaining unreturned order-item quantity.',
        );
      }
      normalized.push({ orderItemId: orderItem.id, quantity });
    }
    return normalized;
  }
}

function returnWhere(query: ReturnListQueryDto): Prisma.ReturnRequestWhereInput {
  const where: Prisma.ReturnRequestWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { reason: { contains: search } },
      { order: { orderNumber: { contains: search } } },
      { order: { customer: { name: { contains: search } } } },
      { order: { customer: { phone: { contains: search } } } },
    ];
  }
  const status = parseChoice(
    query.status,
    'status',
    RETURN_STATUSES,
    'Select a valid choice.',
  );
  if (status) {
    where.status = status;
  }
  const orderId = parseOptionalInt(query.order, 'order');
  if (orderId) {
    where.orderId = orderId;
  }
  return where;
}

function refundWhere(query: RefundListQueryDto): Prisma.RefundWhereInput {
  const where: Prisma.RefundWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { referenceNumber: { contains: search } },
      { note: { contains: search } },
      { returnRequest: { order: { orderNumber: { contains: search } } } },
      {
        returnRequest: {
          order: { customer: { name: { contains: search } } },
        },
      },
    ];
  }
  const returnId = parseOptionalInt(query.return_request, 'return_request');
  if (returnId) {
    where.returnRequestId = returnId;
  }
  const method = parseChoice(
    query.method,
    'method',
    REFUND_METHODS,
    'Select a valid choice.',
  );
  if (method) {
    where.method = method;
  }
  const status = parseChoice(
    query.status,
    'status',
    REFUND_STATUSES,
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

function serializeReturn(row: LoadedReturn, detail: boolean) {
  const payload = {
    id: serializeId(row.id),
    order: serializeId(row.orderId),
    order_number: row.order.orderNumber,
    order_status: row.order.status,
    customer_name: row.order.customer.name,
    customer_phone: row.order.customer.phone,
    reason: row.reason,
    status: row.status,
    items: row.items.map((item) => ({
      id: serializeId(item.id),
      order_item: serializeId(item.orderItemId),
      product: serializeId(item.orderItem.productId),
      product_name: item.orderItem.productName,
      quantity: moneyString(item.quantity),
      unit_price: moneyString(item.orderItem.unitPrice),
      order_quantity: moneyString(item.orderItem.quantity),
    })),
    created_at: serializeDateTime(row.createdAt),
    updated_at: serializeDateTime(row.updatedAt),
  };
  if (!detail) {
    return payload;
  }
  return {
    ...payload,
    refunds: row.refunds.map(serializeRefund),
  };
}

function serializeRefund(refund: LoadedRefund) {
  return {
    id: serializeId(refund.id),
    return_request: serializeId(refund.returnRequestId),
    order: serializeId(refund.returnRequest.orderId),
    order_number: refund.returnRequest.order.orderNumber,
    amount: moneyString(refund.amount),
    method: refund.method,
    status: refund.status,
    reference_number: refund.referenceNumber,
    note: refund.note,
    refunded_at: serializeDateTime(refund.refundedAt),
    created_at: serializeDateTime(refund.createdAt),
  };
}

function assertOrderReturnable(status: string): void {
  if (status === 'cancelled') {
    throw new ConflictError('Returns cannot be created for a cancelled order.');
  }
  if (
    !RETURNABLE_ORDER_STATUSES.includes(
      status as (typeof RETURNABLE_ORDER_STATUSES)[number],
    )
  ) {
    throw new ConflictError(
      'Returns can only be created for orders that are shipping or completed.',
    );
  }
}

function applyTransition(current: string, next: string): void {
  if (current === next) {
    return;
  }
  const allowed = ALLOWED_TRANSITIONS[current] ?? [];
  if (!allowed.includes(next)) {
    throw new ConflictError(
      `Cannot change return status from ${current} to ${next}.`,
    );
  }
}

function returnItemsValue(row: LoadedReturn) {
  return row.items.reduce(
    (sum, item) => addMoney(sum, mulMoney(item.quantity, item.orderItem.unitPrice)),
    money(0),
  );
}

function completedRefundAmount(row: LoadedReturn) {
  return row.refunds
    .filter((refund) => refund.status === 'completed')
    .reduce((sum, refund) => addMoney(sum, refund.amount), money(0));
}

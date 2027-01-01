export const RETURN_STATUSES = [
  'requested',
  'approved',
  'received',
  'refunded',
  'rejected',
] as const;
export const RETURN_STATUS_TARGETS = [
  'approved',
  'received',
  'rejected',
] as const;
export const REFUND_METHODS = ['cash', 'kpay', 'aya_pay'] as const;
export const REFUND_STATUSES = ['pending', 'completed', 'failed'] as const;

export const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
  requested: ['approved', 'rejected'],
  approved: ['received'],
  received: [],
  refunded: [],
  rejected: [],
};

export const OPEN_STATUSES = ['requested', 'approved', 'received'] as const;
export const QUANTITY_RESERVED_STATUSES = [
  'requested',
  'approved',
  'received',
  'refunded',
] as const;
export const RETURNABLE_ORDER_STATUSES = ['shipping', 'completed'] as const;

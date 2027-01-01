export const DELIVERY_PROVIDERS = ['royal', 'biker'] as const;
export const DELIVERY_STATUSES = [
  'pending',
  'assigned',
  'picked_up',
  'in_transit',
  'delivered',
  'failed',
  'returned',
  'cancelled',
] as const;
export const DELIVERY_PAYMENT_METHODS = ['cash', 'kpay', 'aya_pay'] as const;
export const DELIVERY_PAYMENT_STATUSES = [
  'pending',
  'completed',
  'failed',
] as const;
export const DERIVED_PAYMENT_STATUSES = ['unpaid', 'partial', 'paid'] as const;

export const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
  pending: ['assigned', 'cancelled'],
  assigned: ['picked_up', 'failed', 'cancelled'],
  picked_up: ['in_transit', 'failed', 'cancelled'],
  in_transit: ['delivered', 'failed', 'cancelled'],
  failed: ['assigned', 'returned', 'cancelled'],
  delivered: [],
  returned: [],
  cancelled: [],
};

export const EDITABLE_STATUSES = new Set([
  'pending',
  'assigned',
  'picked_up',
  'in_transit',
  'failed',
]);

export const CANCELABLE_STATUSES = new Set([
  'pending',
  'assigned',
  'picked_up',
  'in_transit',
  'failed',
]);

export const CREATE_STATUSES = new Set(['pending', 'assigned']);

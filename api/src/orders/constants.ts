export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipping',
  'completed',
  'cancelled',
] as const;

export const ORDER_PAYMENT_TYPES = [
  'cash_paid',
  'deli_chgs_only',
  'package_only',
] as const;

export const FULFILLMENT_CHANNELS = [
  'delivery',
  'royal',
  'freelance',
  'gate',
  'not_delivery',
  'return',
] as const;

export const DERIVED_PAYMENT_STATUSES = ['unpaid', 'partial', 'paid'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type OrderPaymentType = (typeof ORDER_PAYMENT_TYPES)[number];
export type FulfillmentChannel = (typeof FULFILLMENT_CHANNELS)[number];
export type DerivedPaymentStatus = (typeof DERIVED_PAYMENT_STATUSES)[number];

export const DELIVERY_DATE_REQUIRED =
  'Delivery date is required when channel is Delivery.';

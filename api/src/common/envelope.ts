export type PaginationMeta = {
  count: number;
  page: number;
  page_size: number;
};

export type SuccessEnvelope<T> = {
  success: true;
  data: T;
  meta?: PaginationMeta;
  message?: string;
};

export type ErrorEnvelope = {
  success: false;
  data: Record<string, never>;
  errors: Record<string, unknown>;
  message: string;
};

export type PaginatedPayload<T> = {
  data: T;
  meta: PaginationMeta;
  message?: string;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isSuccessEnvelope(
  value: unknown,
): value is SuccessEnvelope<unknown> {
  return isRecord(value) && value.success === true && 'data' in value;
}

export function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  return (
    isRecord(value) &&
    value.success === false &&
    'data' in value &&
    'errors' in value &&
    'message' in value
  );
}

export function isPaginatedPayload(
  value: unknown,
): value is PaginatedPayload<unknown> {
  if (!isRecord(value) || !('data' in value) || !isRecord(value.meta)) {
    return false;
  }
  const meta = value.meta;
  return (
    typeof meta.count === 'number' &&
    typeof meta.page === 'number' &&
    typeof meta.page_size === 'number'
  );
}

export function successEnvelope<T>(
  data: T,
  extras: { meta?: PaginationMeta; message?: string } = {},
): SuccessEnvelope<T> {
  const payload: SuccessEnvelope<T> = {
    success: true,
    data: (data ?? {}) as T,
  };
  if (extras.meta) {
    payload.meta = extras.meta;
  }
  if (extras.message) {
    payload.message = extras.message;
  }
  return payload;
}

export function errorEnvelope(
  message: string,
  errors: Record<string, unknown> = {},
): ErrorEnvelope {
  return {
    success: false,
    data: {},
    errors,
    message,
  };
}

import { NotFoundException } from '@nestjs/common';
import type { PaginationMeta } from './envelope.js';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export type PageQuery = {
  page?: number;
  page_size?: number;
};

export function resolvePagination(query: PageQuery): {
  page: number;
  pageSize: number;
  skip: number;
} {
  const page = query.page ?? 1;
  const requestedSize = query.page_size ?? DEFAULT_PAGE_SIZE;
  const pageSize = Math.min(Math.max(requestedSize, 1), MAX_PAGE_SIZE);

  if (!Number.isInteger(page) || page < 1) {
    throw new NotFoundException('Invalid page.');
  }

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
  };
}

export function paginatedResult<T>(
  data: T[],
  count: number,
  page: number,
  pageSize: number,
): { data: T[]; meta: PaginationMeta } {
  const lastPage = Math.max(1, Math.ceil(count / pageSize) || 1);
  if (count === 0 && page !== 1) {
    throw new NotFoundException('Invalid page.');
  }
  if (count > 0 && page > lastPage) {
    throw new NotFoundException('Invalid page.');
  }

  return {
    data,
    meta: {
      count,
      page,
      page_size: pageSize,
    },
  };
}

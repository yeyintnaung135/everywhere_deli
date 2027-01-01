import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Product } from '../generated/prisma/client.js';
import {
  isPrismaCode,
  parsePrice,
  parseResourceId,
  serializeDate,
  serializeId,
  serializeMoney,
  throwIfReferenced,
} from '../common/catalog.js';
import type { CatalogListQueryDto } from '../common/catalog-query.js';
import { paginatedResult, resolvePagination } from '../common/pagination.js';
import {
  cleanCode,
  cleanPlainText,
  cleanSearch,
  containsFilter,
  fieldError,
  parseBool,
} from '../common/plain-text.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ProductPatchDto, ProductWriteDto } from './dto.js';

const PRODUCT_NOT_FOUND = 'Product not found.';
const DUPLICATE_SKU = 'A product with this SKU already exists.';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CatalogListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const where = productWhere(query);
    const [count, products] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ]);
    return paginatedResult(
      products.map(serializeProduct),
      count,
      page,
      pageSize,
    );
  }

  async get(productId: string) {
    return serializeProduct(await this.requireProduct(productId));
  }

  async create(body: ProductWriteDto) {
    const sku = await this.requireUniqueSku(body.sku);
    const now = new Date();
    try {
      const product = await this.prisma.product.create({
        data: {
          name: cleanPlainText(body.name, {
            field: 'name',
            maxLength: 200,
            required: true,
          }),
          sku,
          description: cleanPlainText(body.description ?? '', {
            field: 'description',
            maxLength: 5000,
            allowNewlines: true,
          }),
          price: parsePrice(body.price),
          isActive: body.is_active ?? true,
          createdAt: now,
          updatedAt: now,
        },
      });
      return serializeProduct(product);
    } catch (error) {
      if (isPrismaCode(error, 'P2002')) {
        fieldError('sku', DUPLICATE_SKU);
      }
      throw error;
    }
  }

  async update(productId: string, body: ProductPatchDto) {
    const product = await this.requireProduct(productId);
    const data: Prisma.ProductUncheckedUpdateInput = { updatedAt: new Date() };
    if (body.name !== undefined) {
      data.name = cleanPlainText(body.name, {
        field: 'name',
        maxLength: 200,
        required: true,
      });
    }
    if (body.sku !== undefined) {
      data.sku = await this.requireUniqueSku(body.sku, product.id);
    }
    if (body.description !== undefined) {
      data.description = cleanPlainText(body.description, {
        field: 'description',
        maxLength: 5000,
        allowNewlines: true,
      });
    }
    if (body.price !== undefined) {
      data.price = parsePrice(body.price);
    }
    if (body.is_active !== undefined) {
      data.isActive = body.is_active;
    }
    try {
      const updated = await this.prisma.product.update({
        where: { id: product.id },
        data,
      });
      return serializeProduct(updated);
    } catch (error) {
      if (isPrismaCode(error, 'P2002')) {
        fieldError('sku', DUPLICATE_SKU);
      }
      throw error;
    }
  }

  async remove(productId: string) {
    const product = await this.requireProduct(productId);
    const payload = serializeProduct(product);
    try {
      await this.prisma.product.delete({ where: { id: product.id } });
    } catch (error) {
      throwIfReferenced(error);
    }
    return payload;
  }

  private async requireProduct(productId: string): Promise<Product> {
    const id = parseResourceId(productId, PRODUCT_NOT_FOUND);
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException(PRODUCT_NOT_FOUND);
    }
    return product;
  }

  private async requireUniqueSku(
    value: unknown,
    excludeId?: bigint,
  ): Promise<string> {
    const sku = cleanCode(value, {
      field: 'sku',
      maxLength: 100,
      required: true,
    });
    const existing = await this.prisma.product.findUnique({ where: { sku } });
    if (existing && existing.id !== excludeId) {
      fieldError('sku', DUPLICATE_SKU);
    }
    return sku;
  }
}

function productWhere(query: CatalogListQueryDto): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { sku: { contains: search } },
      { description: { contains: search } },
    ];
  }
  const active = parseBool(query.is_active);
  if (active !== null) {
    where.isActive = active;
  }
  const name = containsFilter(query.name);
  if (name) {
    where.name = name;
  }
  const sku = containsFilter(query.sku);
  if (sku) {
    where.sku = sku;
  }
  return where;
}

export function serializeProduct(product: Product) {
  return {
    id: serializeId(product.id),
    name: product.name,
    sku: product.sku,
    description: product.description,
    price: serializeMoney(product.price),
    is_active: product.isActive,
    created_at: serializeDate(product.createdAt),
    updated_at: serializeDate(product.updatedAt),
  };
}

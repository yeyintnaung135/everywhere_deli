import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Shop } from '../generated/prisma/client.js';
import {
  parseResourceId,
  serializeDate,
  serializeId,
} from '../common/catalog.js';
import type { CatalogListQueryDto } from '../common/catalog-query.js';
import { paginatedResult, resolvePagination } from '../common/pagination.js';
import {
  cleanPhone,
  cleanPlainText,
  cleanSearch,
  containsFilter,
  parseBool,
} from '../common/plain-text.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ShopPatchDto, ShopWriteDto } from './dto.js';

const SHOP_NOT_FOUND = 'Shop not found.';

@Injectable()
export class ShopsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CatalogListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const where = shopWhere(query);
    const [count, shops] = await this.prisma.$transaction([
      this.prisma.shop.count({ where }),
      this.prisma.shop.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ]);
    return paginatedResult(shops.map(serializeShop), count, page, pageSize);
  }

  async get(shopId: string) {
    return serializeShop(await this.requireShop(shopId));
  }

  async create(body: ShopWriteDto) {
    const now = new Date();
    const shop = await this.prisma.shop.create({
      data: {
        name: cleanPlainText(body.name, {
          field: 'name',
          maxLength: 150,
          required: true,
        }),
        phone: cleanPhone(body.phone ?? '', {
          field: 'phone',
          maxLength: 30,
          required: false,
        }),
        address: cleanPlainText(body.address ?? '', {
          field: 'address',
          maxLength: 2000,
          allowNewlines: true,
        }),
        note: cleanPlainText(body.note ?? '', {
          field: 'note',
          maxLength: 2000,
          allowNewlines: true,
        }),
        isActive: body.is_active ?? true,
        createdAt: now,
        updatedAt: now,
      },
    });
    return serializeShop(shop);
  }

  async update(shopId: string, body: ShopPatchDto) {
    const shop = await this.requireShop(shopId);
    const data: Prisma.ShopUncheckedUpdateInput = { updatedAt: new Date() };
    if (body.name !== undefined) {
      data.name = cleanPlainText(body.name, {
        field: 'name',
        maxLength: 150,
        required: true,
      });
    }
    if (body.phone !== undefined) {
      data.phone = cleanPhone(body.phone, {
        field: 'phone',
        maxLength: 30,
        required: false,
      });
    }
    if (body.address !== undefined) {
      data.address = cleanPlainText(body.address, {
        field: 'address',
        maxLength: 2000,
        allowNewlines: true,
      });
    }
    if (body.note !== undefined) {
      data.note = cleanPlainText(body.note, {
        field: 'note',
        maxLength: 2000,
        allowNewlines: true,
      });
    }
    if (body.is_active !== undefined) {
      data.isActive = body.is_active;
    }
    const updated = await this.prisma.shop.update({
      where: { id: shop.id },
      data,
    });
    return serializeShop(updated);
  }

  async remove(shopId: string) {
    const shop = await this.requireShop(shopId);
    if (!shop.isActive) {
      return serializeShop(shop);
    }
    const updated = await this.prisma.shop.update({
      where: { id: shop.id },
      data: { isActive: false, updatedAt: new Date() },
    });
    return serializeShop(updated);
  }

  private async requireShop(shopId: string): Promise<Shop> {
    const id = parseResourceId(shopId, SHOP_NOT_FOUND);
    const shop = await this.prisma.shop.findUnique({ where: { id } });
    if (!shop) {
      throw new NotFoundException(SHOP_NOT_FOUND);
    }
    return shop;
  }
}

function shopWhere(query: CatalogListQueryDto): Prisma.ShopWhereInput {
  const where: Prisma.ShopWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { phone: { contains: search } },
      { address: { contains: search } },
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
  const phone = containsFilter(query.phone);
  if (phone) {
    where.phone = phone;
  }
  return where;
}

export function serializeShop(shop: Shop) {
  return {
    id: serializeId(shop.id),
    name: shop.name,
    phone: shop.phone,
    address: shop.address,
    note: shop.note,
    is_active: shop.isActive,
    created_at: serializeDate(shop.createdAt),
    updated_at: serializeDate(shop.updatedAt),
  };
}

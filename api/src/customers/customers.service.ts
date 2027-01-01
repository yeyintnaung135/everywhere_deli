import { Injectable, NotFoundException } from '@nestjs/common';
import type { Customer, Prisma } from '../generated/prisma/client.js';
import {
  parseResourceId,
  serializeDate,
  serializeId,
  throwIfReferenced,
} from '../common/catalog.js';
import type { CatalogListQueryDto } from '../common/catalog-query.js';
import {
  DEFAULT_LOCATION,
  INVALID_CITY,
  INVALID_TOWNSHIP,
  canonicalizeCity,
  canonicalizeTownship,
  defaultLocation,
} from '../common/locations.js';
import { paginatedResult, resolvePagination } from '../common/pagination.js';
import {
  cleanPhone,
  cleanPlainText,
  cleanSearch,
  containsFilter,
  fieldError,
  parseBool,
} from '../common/plain-text.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CustomerPatchDto, CustomerWriteDto } from './dto.js';

const CUSTOMER_NOT_FOUND = 'Customer not found.';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CatalogListQueryDto) {
    const { page, pageSize, skip } = resolvePagination(query);
    const where = customerWhere(query);
    const [count, customers] = await this.prisma.$transaction([
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ]);
    return paginatedResult(
      customers.map(serializeCustomer),
      count,
      page,
      pageSize,
    );
  }

  async get(customerId: string) {
    return serializeCustomer(await this.requireCustomer(customerId));
  }

  async create(body: CustomerWriteDto) {
    const fields = resolveCustomerWrite(body);
    const now = new Date();
    const customer = await this.prisma.customer.create({
      data: {
        name: fields.name ?? '',
        phone: fields.phone ?? '',
        phone2: fields.phone2 ?? '',
        address: fields.address ?? '',
        city: fields.city ?? DEFAULT_LOCATION,
        township: fields.township ?? DEFAULT_LOCATION,
        note: fields.note ?? '',
        isActive: fields.isActive ?? true,
        createdAt: now,
        updatedAt: now,
      },
    });
    return serializeCustomer(customer);
  }

  async update(customerId: string, body: CustomerPatchDto) {
    const customer = await this.requireCustomer(customerId);
    const fields = resolveCustomerWrite(body, customer);
    const updated = await this.prisma.customer.update({
      where: { id: customer.id },
      data: {
        ...fields,
        updatedAt: new Date(),
      },
    });
    return serializeCustomer(updated);
  }

  async remove(customerId: string) {
    const customer = await this.requireCustomer(customerId);
    const payload = serializeCustomer(customer);
    try {
      await this.prisma.customer.delete({ where: { id: customer.id } });
    } catch (error) {
      throwIfReferenced(error);
    }
    return payload;
  }

  private async requireCustomer(customerId: string): Promise<Customer> {
    const id = parseResourceId(customerId, CUSTOMER_NOT_FOUND);
    const customer = await this.prisma.customer.findUnique({
      where: { id },
    });
    if (!customer) {
      throw new NotFoundException(CUSTOMER_NOT_FOUND);
    }
    return customer;
  }
}

function customerWhere(query: CatalogListQueryDto): Prisma.CustomerWhereInput {
  const where: Prisma.CustomerWhereInput = {};
  const search = cleanSearch(query.search);
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { phone: { contains: search } },
      { phone2: { contains: search } },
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

type CustomerWriteFields = {
  name?: string;
  phone?: string;
  phone2?: string;
  address?: string;
  city?: string;
  township?: string;
  note?: string;
  isActive?: boolean;
};

function resolveCustomerWrite(
  body: CustomerWriteDto | CustomerPatchDto,
  instance?: Customer,
): CustomerWriteFields {
  const creating = instance == null;
  const fields: CustomerWriteFields = {};

  if (creating || body.name !== undefined) {
    fields.name = cleanPlainText(body.name, {
      field: 'name',
      maxLength: 150,
      required: true,
    });
  }
  if (creating || body.phone !== undefined) {
    fields.phone = cleanPhone(body.phone, {
      field: 'phone',
      maxLength: 30,
      required: true,
    });
  }
  if (creating || body.phone2 !== undefined) {
    fields.phone2 = cleanPhone(body.phone2 ?? '', {
      field: 'phone2',
      maxLength: 30,
      required: false,
    });
  }
  if (creating || body.address !== undefined) {
    fields.address = cleanPlainText(body.address ?? '', {
      field: 'address',
      maxLength: 2000,
      allowNewlines: true,
    });
  }
  if (creating || body.note !== undefined) {
    fields.note = cleanPlainText(body.note ?? '', {
      field: 'note',
      maxLength: 2000,
      allowNewlines: true,
    });
  }
  if (body.is_active !== undefined) {
    fields.isActive = body.is_active;
  } else if (creating) {
    fields.isActive = true;
  }

  const cityProvided = creating || body.city !== undefined;
  const townshipProvided = creating || body.township !== undefined;
  const city = cityProvided
    ? resolveCity(body.city, instance)
    : (instance?.city ?? DEFAULT_LOCATION);
  const township = townshipProvided
    ? resolveTownship(body.township)
    : (instance?.township ?? DEFAULT_LOCATION);

  const canonicalTownship = canonicalizeTownship(city, township);
  if (canonicalTownship) {
    if (cityProvided) {
      fields.city = city;
    }
    if (townshipProvided || cityProvided) {
      fields.township = canonicalTownship;
    }
  } else if (
    instance &&
    township === instance.township &&
    city === instance.city
  ) {
    if (cityProvided) {
      fields.city = city;
    }
    if (townshipProvided) {
      fields.township = township;
    }
  } else {
    fieldError('township', INVALID_TOWNSHIP);
  }

  return fields;
}

function resolveCity(value: string | undefined, instance?: Customer): string {
  const cleaned = cleanPlainText(value ?? '', {
    field: 'city',
    maxLength: 100,
  });
  if (!cleaned) {
    return DEFAULT_LOCATION;
  }
  const canonical = canonicalizeCity(cleaned);
  if (canonical) {
    return canonical;
  }
  if (instance && cleaned === instance.city) {
    return cleaned;
  }
  fieldError('city', INVALID_CITY);
}

function resolveTownship(value: string | undefined): string {
  const cleaned = cleanPlainText(value ?? '', {
    field: 'township',
    maxLength: 100,
  });
  return defaultLocation(cleaned);
}

export function serializeCustomer(customer: Customer) {
  return {
    id: serializeId(customer.id),
    name: customer.name,
    phone: customer.phone,
    phone2: customer.phone2,
    address: customer.address,
    city: customer.city,
    township: customer.township,
    note: customer.note,
    is_active: customer.isActive,
    created_at: serializeDate(customer.createdAt),
    updated_at: serializeDate(customer.updatedAt),
  };
}

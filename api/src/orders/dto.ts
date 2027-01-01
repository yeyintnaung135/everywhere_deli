import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  FULFILLMENT_CHANNELS,
  ORDER_PAYMENT_TYPES,
  ORDER_STATUSES,
} from './constants.js';

function optionalNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  return Number(value);
}

function optionalMoney(value: unknown): unknown {
  if (value === undefined || value === null || value === '') {
    return value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  return value;
}

export class OrderItemWriteDto {
  @ApiProperty()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  product: number;

  @ApiProperty()
  @Transform(({ value }) => optionalMoney(value))
  @IsString()
  quantity: string;
}

export class OrderListQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  page_size?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  exclude_status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payment_status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payment_type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fulfillment_channel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  customer?: string;

  @ApiPropertyOptional()
  @IsOptional()
  shop?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  order_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  created_from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  created_to?: string;
}

export class OrderStatsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  created_from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  created_to?: string;
}

export class OrderCreateDto {
  @ApiProperty()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  shop: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  customer?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_phone2?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_township?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pickup_date?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  delivery_date?: string | null;

  @ApiPropertyOptional({ type: [OrderItemWriteDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemWriteDto)
  items?: OrderItemWriteDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  original_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  discount_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  delivery_fee?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  total_amount?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(ORDER_PAYMENT_TYPES)
  payment_type?: (typeof ORDER_PAYMENT_TYPES)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(FULFILLMENT_CHANNELS)
  fulfillment_channel?: (typeof FULFILLMENT_CHANNELS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  other_receivable?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  other_payable?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  cash_receive?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  cash_received_from_royal?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  royal_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  royal_receive_date?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  royal_payment_status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  royal_receive_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cash_paid_at?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  cash_paid_amount?: string;
}

export class OrderUpdateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  shop?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  customer?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_phone2?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiver_township?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pickup_date?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  delivery_date?: string | null;

  @ApiPropertyOptional({ type: [OrderItemWriteDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemWriteDto)
  items?: OrderItemWriteDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  original_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  discount_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  delivery_fee?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  total_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(ORDER_PAYMENT_TYPES)
  payment_type?: (typeof ORDER_PAYMENT_TYPES)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(FULFILLMENT_CHANNELS)
  fulfillment_channel?: (typeof FULFILLMENT_CHANNELS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(ORDER_STATUSES)
  status?: (typeof ORDER_STATUSES)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  other_receivable?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  other_payable?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  cash_receive?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  cash_received_from_royal?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  royal_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  royal_receive_date?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  royal_payment_status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  royal_receive_amount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cash_paid_at?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  cash_paid_amount?: string;
}

export class OrderStatusDto {
  @ApiProperty()
  @IsIn(ORDER_STATUSES)
  status: (typeof ORDER_STATUSES)[number];
}

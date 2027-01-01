import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import {
  DELIVERY_PAYMENT_METHODS,
  DELIVERY_PAYMENT_STATUSES,
  DELIVERY_PROVIDERS,
  DELIVERY_STATUSES,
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
  return String(value);
}

export class DeliveryListQueryDto {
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
  provider?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payment_status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  order?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tracking_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  created_from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  created_to?: string;
}

export class DeliveryCreateDto {
  @ApiProperty()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  order: number;

  @ApiProperty()
  @IsIn(DELIVERY_PROVIDERS)
  provider: (typeof DELIVERY_PROVIDERS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tracking_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rider_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rider_phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  provider_charge?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['pending', 'assigned'])
  status?: 'pending' | 'assigned';
}

export class DeliveryUpdateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(DELIVERY_PROVIDERS)
  provider?: (typeof DELIVERY_PROVIDERS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tracking_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rider_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rider_phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalMoney(value))
  provider_charge?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(DELIVERY_STATUSES)
  status?: (typeof DELIVERY_STATUSES)[number];
}

export class DeliveryStatusDto {
  @ApiProperty()
  @IsIn(DELIVERY_STATUSES)
  status: (typeof DELIVERY_STATUSES)[number];
}

export class DeliveryPaymentListQueryDto {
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
  delivery?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  method?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reference_number?: string;
}

export class DeliveryPaymentWriteDto {
  @ApiProperty()
  @Transform(({ value }) => optionalMoney(value))
  @IsString()
  amount: string;

  @ApiProperty()
  @IsIn(DELIVERY_PAYMENT_METHODS)
  method: (typeof DELIVERY_PAYMENT_METHODS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(DELIVERY_PAYMENT_STATUSES)
  status?: (typeof DELIVERY_PAYMENT_STATUSES)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reference_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paid_at?: string | null;
}

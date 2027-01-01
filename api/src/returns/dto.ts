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
  REFUND_METHODS,
  REFUND_STATUSES,
  RETURN_STATUS_TARGETS,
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

export class ReturnListQueryDto {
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
  order?: string;
}

export class ReturnItemWriteDto {
  @ApiProperty()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  order_item: number;

  @ApiProperty()
  @Transform(({ value }) => optionalMoney(value))
  @IsString()
  quantity: string;
}

export class ReturnCreateDto {
  @ApiProperty()
  @Transform(({ value }) => optionalNumber(value))
  @IsInt()
  @Min(1)
  order: number;

  @ApiProperty()
  @IsString()
  reason: string;

  @ApiProperty({ type: [ReturnItemWriteDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReturnItemWriteDto)
  items: ReturnItemWriteDto[];
}

export class ReturnUpdateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ type: [ReturnItemWriteDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReturnItemWriteDto)
  items?: ReturnItemWriteDto[];
}

export class ReturnStatusDto {
  @ApiProperty()
  @IsIn(RETURN_STATUS_TARGETS)
  status: (typeof RETURN_STATUS_TARGETS)[number];
}

export class RefundListQueryDto {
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
  return_request?: string;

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

export class RefundWriteDto {
  @ApiProperty()
  @Transform(({ value }) => optionalMoney(value))
  @IsString()
  amount: string;

  @ApiProperty()
  @IsIn(REFUND_METHODS)
  method: (typeof REFUND_METHODS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(REFUND_STATUSES)
  status?: (typeof REFUND_STATUSES)[number];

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
  refunded_at?: string | null;
}

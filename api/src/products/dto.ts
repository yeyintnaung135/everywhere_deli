import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

function optionalBoolean(value: unknown): unknown {
  if (value === true || value === 'true' || value === 1 || value === '1') {
    return true;
  }
  if (value === false || value === 'false' || value === 0 || value === '0') {
    return false;
  }
  return value;
}

function optionalPrice(value: unknown): unknown {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  return value;
}

export class ProductWriteDto {
  @ApiProperty({ example: 'Coca Cola' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'PRD-001' })
  @IsString()
  sku: string;

  @ApiProperty({ example: '1500.00' })
  @Transform(({ value }) => optionalPrice(value))
  @IsString()
  price: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalBoolean(value))
  @IsBoolean()
  is_active?: boolean;
}

export class ProductPatchDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sku?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalPrice(value))
  @IsString()
  price?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => optionalBoolean(value))
  @IsBoolean()
  is_active?: boolean;
}

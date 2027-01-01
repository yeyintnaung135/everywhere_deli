import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { API_ROLES } from '../common/roles.js';

const USERNAME_RE = /^[\p{L}\p{N}_.@+-]+$/u;

export class LoginDto {
  @ApiProperty({ example: 'staff' })
  @IsString()
  @MinLength(1)
  username: string;

  @ApiProperty({ example: 'DeliDemo123!' })
  @IsString()
  @MinLength(1)
  password: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  refresh: string;
}

export class LogoutDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  refresh: string;
}

export class UserCreateDto {
  @ApiProperty({ example: 'new_staff' })
  @IsString()
  @MaxLength(150)
  @Matches(USERNAME_RE, {
    message:
      'Enter a valid username. This value may contain only letters, numbers, and @/./+/-/_ characters.',
  })
  username: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  password: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  first_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  last_name?: string;

  @ApiProperty({ enum: API_ROLES })
  @IsIn(API_ROLES)
  role: (typeof API_ROLES)[number];
}

export class UserListQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Transform(({ value }) => (value === undefined || value === '' ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Transform(({ value }) => (value === undefined || value === '' ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  page_size?: number;
}

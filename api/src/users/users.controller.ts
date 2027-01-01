import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { UserCreateDto, UserListQueryDto } from '../auth/dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth('BearerAuth')
@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('roles')
  @ApiOperation({ summary: 'List roles' })
  listRoles() {
    return this.users.listRoles();
  }

  @Get('users')
  @ApiOperation({ summary: 'List users' })
  listUsers(@CurrentUser() user: AuthUser, @Query() query: UserListQueryDto) {
    return this.users.listUsers(user, query);
  }

  @Post('users')
  @HttpCode(201)
  @Roles('admin', 'manager')
  @ApiOperation({ summary: 'Create user' })
  createUser(@CurrentUser() user: AuthUser, @Body() body: UserCreateDto) {
    return this.users.createUser(user, body);
  }
}

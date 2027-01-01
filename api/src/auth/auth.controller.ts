import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from './auth.types.js';
import { AuthService } from './auth.service.js';
import { CurrentUser, Public } from './decorators.js';
import { LoginDto, LogoutDto, RefreshDto } from './dto.js';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Log in' })
  @ApiOkResponse({ description: 'JWT access/refresh pair.' })
  login(@Body() body: LoginDto) {
    return this.auth.login(body.username, body.password);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Refresh tokens' })
  refresh(@Body() body: RefreshDto) {
    return this.auth.refresh(body.refresh);
  }

  @Post('logout')
  @HttpCode(200)
  @ApiBearerAuth('BearerAuth')
  @ApiOperation({ summary: 'Log out' })
  async logout(@CurrentUser() user: AuthUser, @Body() body: LogoutDto) {
    await this.auth.logout(user, body.refresh);
    return {};
  }

  @Get('me')
  @ApiBearerAuth('BearerAuth')
  @ApiOperation({ summary: 'Current user' })
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user);
  }
}

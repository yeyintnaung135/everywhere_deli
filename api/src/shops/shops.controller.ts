import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators.js';
import { CatalogListQueryDto } from '../common/catalog-query.js';
import { ShopPatchDto, ShopWriteDto } from './dto.js';
import { ShopsService } from './shops.service.js';

@ApiTags('Shops')
@ApiBearerAuth('BearerAuth')
@Controller()
export class ShopsController {
  constructor(private readonly shops: ShopsService) {}

  @Get('shops')
  @ApiOperation({ summary: 'List shops' })
  list(@Query() query: CatalogListQueryDto) {
    return this.shops.list(query);
  }

  @Post('shops')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Create shop' })
  create(@Body() body: ShopWriteDto) {
    return this.shops.create(body);
  }

  @Get('shops/:shopId')
  @ApiOperation({ summary: 'Retrieve shop' })
  get(@Param('shopId') shopId: string) {
    return this.shops.get(shopId);
  }

  @Patch('shops/:shopId')
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Update shop' })
  update(@Param('shopId') shopId: string, @Body() body: ShopPatchDto) {
    return this.shops.update(shopId, body);
  }

  @Delete('shops/:shopId')
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Delete shop' })
  remove(@Param('shopId') shopId: string) {
    return this.shops.remove(shopId);
  }
}

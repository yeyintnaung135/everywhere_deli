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
import { ProductPatchDto, ProductWriteDto } from './dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('Products')
@ApiBearerAuth('BearerAuth')
@Controller()
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get('products')
  @ApiOperation({ summary: 'List products' })
  list(@Query() query: CatalogListQueryDto) {
    return this.products.list(query);
  }

  @Post('products')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Create product' })
  create(@Body() body: ProductWriteDto) {
    return this.products.create(body);
  }

  @Get('products/:productId')
  @ApiOperation({ summary: 'Retrieve product' })
  get(@Param('productId') productId: string) {
    return this.products.get(productId);
  }

  @Patch('products/:productId')
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Update product' })
  update(
    @Param('productId') productId: string,
    @Body() body: ProductPatchDto,
  ) {
    return this.products.update(productId, body);
  }

  @Delete('products/:productId')
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Delete product' })
  remove(@Param('productId') productId: string) {
    return this.products.remove(productId);
  }
}

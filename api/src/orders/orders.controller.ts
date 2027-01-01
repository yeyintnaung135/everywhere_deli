import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { memoryStorage } from 'multer';
import { Roles } from '../auth/decorators.js';
import {
  OrderCreateDto,
  OrderListQueryDto,
  OrderStatsQueryDto,
  OrderStatusDto,
  OrderUpdateDto,
} from './dto.js';
import { XLSX_CONTENT_TYPE } from './export.js';
import { OrdersService } from './orders.service.js';

@ApiTags('Orders')
@ApiBearerAuth('BearerAuth')
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('orders/stats')
  @ApiOperation({ summary: 'Order stats' })
  stats(@Query() query: OrderStatsQueryDto) {
    return this.orders.stats(query);
  }

  @Get('orders/export')
  @Header('Content-Type', XLSX_CONTENT_TYPE)
  @ApiOperation({ summary: 'Export orders to Excel' })
  async export(@Query() query: OrderListQueryDto) {
    const file = await this.orders.export(query);
    return new StreamableFile(file.bytes, {
      type: XLSX_CONTENT_TYPE,
      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  @Get('orders')
  @ApiOperation({ summary: 'List orders' })
  list(@Query() query: OrderListQueryDto, @Req() request: Request) {
    return this.orders.list(query, request);
  }

  @Post('orders')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Create order' })
  create(@Body() body: OrderCreateDto, @Req() request: Request) {
    return this.orders.create(body, request);
  }

  @Get('orders/:orderId')
  @ApiOperation({ summary: 'Retrieve order' })
  get(@Param('orderId') orderId: string, @Req() request: Request) {
    return this.orders.get(orderId, request);
  }

  @Patch('orders/:orderId')
  @Roles('admin')
  @ApiOperation({ summary: 'Update order' })
  update(
    @Param('orderId') orderId: string,
    @Body() body: OrderUpdateDto,
    @Req() request: Request,
  ) {
    return this.orders.update(orderId, body, request);
  }

  @Post('orders/:orderId/status')
  @HttpCode(200)
  @Roles('admin')
  @ApiOperation({ summary: 'Change order status' })
  changeStatus(
    @Param('orderId') orderId: string,
    @Body() body: OrderStatusDto,
    @Req() request: Request,
  ) {
    return this.orders.changeStatus(orderId, body.status, request);
  }

  @Post('orders/:orderId/cancel')
  @HttpCode(200)
  @Roles('admin')
  @ApiOperation({ summary: 'Cancel order' })
  cancel(@Param('orderId') orderId: string, @Req() request: Request) {
    return this.orders.cancel(orderId, request);
  }

  @Post('orders/:orderId/parcel-photo')
  @HttpCode(200)
  @Roles('admin')
  @UseInterceptors(
    FileInterceptor('parcel_photo', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload parcel photo' })
  uploadPhoto(
    @Param('orderId') orderId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() request: Request,
  ) {
    return this.orders.setParcelPhoto(orderId, file, request);
  }

  @Delete('orders/:orderId/parcel-photo')
  @Roles('admin')
  @ApiOperation({ summary: 'Delete parcel photo' })
  deletePhoto(@Param('orderId') orderId: string, @Req() request: Request) {
    return this.orders.clearParcelPhoto(orderId, request);
  }
}

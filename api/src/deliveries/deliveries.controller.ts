import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators.js';
import { DeliveriesService } from './deliveries.service.js';
import {
  DeliveryCreateDto,
  DeliveryListQueryDto,
  DeliveryPaymentListQueryDto,
  DeliveryPaymentWriteDto,
  DeliveryStatusDto,
  DeliveryUpdateDto,
} from './dto.js';

@ApiTags('Deliveries')
@ApiBearerAuth('BearerAuth')
@Controller()
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesService) {}

  @Get('deliveries')
  @ApiOperation({ summary: 'List deliveries' })
  list(@Query() query: DeliveryListQueryDto) {
    return this.deliveries.list(query);
  }

  @Post('deliveries')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Assign delivery' })
  create(@Body() body: DeliveryCreateDto) {
    return this.deliveries.create(body);
  }

  @Get('deliveries/:deliveryId')
  @ApiOperation({ summary: 'Retrieve delivery' })
  get(@Param('deliveryId') deliveryId: string) {
    return this.deliveries.get(deliveryId);
  }

  @Patch('deliveries/:deliveryId')
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Update delivery' })
  update(
    @Param('deliveryId') deliveryId: string,
    @Body() body: DeliveryUpdateDto,
  ) {
    return this.deliveries.update(deliveryId, body);
  }

  @Post('deliveries/:deliveryId/status')
  @HttpCode(200)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Change delivery status' })
  changeStatus(
    @Param('deliveryId') deliveryId: string,
    @Body() body: DeliveryStatusDto,
  ) {
    return this.deliveries.changeStatus(deliveryId, body.status);
  }

  @Post('deliveries/:deliveryId/cancel')
  @HttpCode(200)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Cancel delivery' })
  cancel(@Param('deliveryId') deliveryId: string) {
    return this.deliveries.cancel(deliveryId);
  }

  @Get('deliveries/:deliveryId/payments')
  @ApiOperation({ summary: 'List delivery payments' })
  listPayments(
    @Param('deliveryId') deliveryId: string,
    @Query() query: DeliveryPaymentListQueryDto,
  ) {
    return this.deliveries.listPaymentsForDelivery(deliveryId, query);
  }

  @Post('deliveries/:deliveryId/payments')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Record delivery payment' })
  createPayment(
    @Param('deliveryId') deliveryId: string,
    @Body() body: DeliveryPaymentWriteDto,
  ) {
    return this.deliveries.createPayment(deliveryId, body);
  }

  @Get('delivery-payments')
  @ApiOperation({ summary: 'List provider payments' })
  paymentHistory(@Query() query: DeliveryPaymentListQueryDto) {
    return this.deliveries.listPayments(query);
  }

  @Get('delivery-payments/:paymentId')
  @ApiOperation({ summary: 'Retrieve provider payment' })
  getPayment(@Param('paymentId') paymentId: string) {
    return this.deliveries.getPayment(paymentId);
  }
}

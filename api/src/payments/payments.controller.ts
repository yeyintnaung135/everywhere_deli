import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators.js';
import { PaymentListQueryDto, PaymentWriteDto } from './dto.js';
import { PaymentsService } from './payments.service.js';

@ApiTags('Payments')
@ApiBearerAuth('BearerAuth')
@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('payments')
  @ApiOperation({ summary: 'List payments' })
  list(@Query() query: PaymentListQueryDto) {
    return this.payments.list(query);
  }

  @Get('payments/:paymentId')
  @ApiOperation({ summary: 'Retrieve payment' })
  get(@Param('paymentId') paymentId: string) {
    return this.payments.get(paymentId);
  }

  @Get('orders/:orderId/payments')
  @ApiOperation({ summary: 'List order payments' })
  listForOrder(
    @Param('orderId') orderId: string,
    @Query() query: PaymentListQueryDto,
  ) {
    return this.payments.listForOrder(orderId, query);
  }

  @Post('orders/:orderId/payments')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Record order payment' })
  createForOrder(
    @Param('orderId') orderId: string,
    @Body() body: PaymentWriteDto,
  ) {
    return this.payments.createForOrder(orderId, body);
  }
}

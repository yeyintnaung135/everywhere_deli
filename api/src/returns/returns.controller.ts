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
import {
  RefundListQueryDto,
  RefundWriteDto,
  ReturnCreateDto,
  ReturnListQueryDto,
  ReturnStatusDto,
  ReturnUpdateDto,
} from './dto.js';
import { ReturnsService } from './returns.service.js';

@ApiTags('Returns')
@ApiBearerAuth('BearerAuth')
@Controller()
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get('returns')
  @ApiOperation({ summary: 'List returns' })
  list(@Query() query: ReturnListQueryDto) {
    return this.returns.list(query);
  }

  @Post('returns')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Create return request' })
  create(@Body() body: ReturnCreateDto) {
    return this.returns.create(body);
  }

  @Get('returns/:returnId')
  @ApiOperation({ summary: 'Retrieve return' })
  get(@Param('returnId') returnId: string) {
    return this.returns.get(returnId);
  }

  @Patch('returns/:returnId')
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Update return' })
  update(@Param('returnId') returnId: string, @Body() body: ReturnUpdateDto) {
    return this.returns.update(returnId, body);
  }

  @Post('returns/:returnId/status')
  @HttpCode(200)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Change return status' })
  changeStatus(
    @Param('returnId') returnId: string,
    @Body() body: ReturnStatusDto,
  ) {
    return this.returns.changeStatus(returnId, body.status);
  }

  @Post('returns/:returnId/reject')
  @HttpCode(200)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Reject return' })
  reject(@Param('returnId') returnId: string) {
    return this.returns.reject(returnId);
  }

  @Get('returns/:returnId/refunds')
  @ApiOperation({ summary: 'List return refunds' })
  listRefunds(
    @Param('returnId') returnId: string,
    @Query() query: RefundListQueryDto,
  ) {
    return this.returns.listRefundsForReturn(returnId, query);
  }

  @Post('returns/:returnId/refunds')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Record refund' })
  createRefund(
    @Param('returnId') returnId: string,
    @Body() body: RefundWriteDto,
  ) {
    return this.returns.createRefund(returnId, body);
  }

  @Get('refunds')
  @ApiOperation({ summary: 'List refunds' })
  refundHistory(@Query() query: RefundListQueryDto) {
    return this.returns.listRefunds(query);
  }

  @Get('refunds/:refundId')
  @ApiOperation({ summary: 'Retrieve refund' })
  getRefund(@Param('refundId') refundId: string) {
    return this.returns.getRefund(refundId);
  }
}

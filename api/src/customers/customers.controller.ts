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
import { CustomersService } from './customers.service.js';
import { CustomerPatchDto, CustomerWriteDto } from './dto.js';

@ApiTags('Customers')
@ApiBearerAuth('BearerAuth')
@Controller()
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get('customers')
  @ApiOperation({ summary: 'List customers' })
  list(@Query() query: CatalogListQueryDto) {
    return this.customers.list(query);
  }

  @Post('customers')
  @HttpCode(201)
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Create customer' })
  create(@Body() body: CustomerWriteDto) {
    return this.customers.create(body);
  }

  @Get('customers/:customerId')
  @ApiOperation({ summary: 'Retrieve customer' })
  get(@Param('customerId') customerId: string) {
    return this.customers.get(customerId);
  }

  @Patch('customers/:customerId')
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Update customer' })
  update(
    @Param('customerId') customerId: string,
    @Body() body: CustomerPatchDto,
  ) {
    return this.customers.update(customerId, body);
  }

  @Delete('customers/:customerId')
  @Roles('admin', 'manager', 'staff')
  @ApiOperation({ summary: 'Delete customer' })
  remove(@Param('customerId') customerId: string) {
    return this.customers.remove(customerId);
  }
}

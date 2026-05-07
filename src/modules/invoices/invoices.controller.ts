import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InvoicesService } from './invoices.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';

@ApiTags('invoices')
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Post()
  create(@Body() dto: CreateInvoiceDto) {
    return this.invoices.create(dto);
  }

  @Patch(':id/select-for-payment')
  selectForPayment(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.invoices.selectForPayment(id);
  }

  @Patch(':id/mark-paid')
  markPaid(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.invoices.markPaid(id);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.invoices.update(id, dto);
  }
}

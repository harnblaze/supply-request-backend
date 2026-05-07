import { Module } from '@nestjs/common';
import { InvoicesFilesController } from './invoices-files.controller';
import { UploadsService } from '../../common/uploads/uploads.service';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

@Module({
  imports: [],
  controllers: [InvoicesController, InvoicesFilesController],
  providers: [InvoicesService, UploadsService],
  exports: [],
})
export class InvoicesModule {}

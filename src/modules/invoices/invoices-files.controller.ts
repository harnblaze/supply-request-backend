import {
  BadRequestException,
  Controller,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadsService } from '../../common/uploads/uploads.service';
import { makeMulterOptions } from '../../common/uploads/multer-options';

@ApiTags('invoices')
@Controller('invoices')
export class InvoicesFilesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
  ) {}

  @Patch(':id/pdf-file')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('pdfFile', makeMulterOptions('pdf')))
  async uploadPdf(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('pdfFile is required');

    const newDbPath = this.uploads.toDbPath(file.filename);

    const existing = await this.prisma.invoice.findUnique({
      where: { id },
      select: { id: true, pdfFile: true },
    });
    if (!existing) {
      await this.uploads.deleteBestEffort(newDbPath);
      throw new NotFoundException('Invoice not found');
    }

    await this.prisma.invoice.update({
      where: { id },
      data: { pdfFile: newDbPath },
      select: { id: true },
    });

    await this.uploads.deleteBestEffort(existing.pdfFile);

    return { pdfFile: newDbPath, url: `/${newDbPath.replaceAll('\\', '/')}` };
  }
}

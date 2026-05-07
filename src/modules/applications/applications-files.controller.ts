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

@ApiTags('applications')
@Controller('applications')
export class ApplicationsFilesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
  ) {}

  @Patch(':id/word-file')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('wordFile', makeMulterOptions('word')))
  async uploadWord(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('wordFile is required');

    const newDbPath = this.uploads.toDbPath(file.filename);

    const existing = await this.prisma.application.findUnique({
      where: { id },
      select: { id: true, wordFile: true },
    });
    if (!existing) {
      await this.uploads.deleteBestEffort(newDbPath);
      throw new NotFoundException('Application not found');
    }

    await this.prisma.application.update({
      where: { id },
      data: { wordFile: newDbPath },
      select: { id: true },
    });

    await this.uploads.deleteBestEffort(existing.wordFile);

    return { wordFile: newDbPath, url: `/${newDbPath.replaceAll('\\', '/')}` };
  }
}

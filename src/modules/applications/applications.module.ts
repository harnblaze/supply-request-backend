import { Module } from '@nestjs/common';
import { ApplicationsFilesController } from './applications-files.controller';
import { UploadsService } from '../../common/uploads/uploads.service';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

@Module({
  imports: [],
  controllers: [ApplicationsController, ApplicationsFilesController],
  providers: [ApplicationsService, UploadsService],
  exports: [],
})
export class ApplicationsModule {}

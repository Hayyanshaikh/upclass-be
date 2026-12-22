import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.ts';
import { SchoolsService } from './schools.service.ts';
import { SchoolsController } from './schools.controller.ts';
import { SchoolDefaultsService } from './school-defaults.service.ts';
import { SchoolSetupService } from './school-setup.service.ts';
import { CloudinaryService } from '../cloudinary/cloudinary.service.ts';

@Module({
  imports: [NotificationsModule],
  controllers: [SchoolsController],
  providers: [SchoolsService, SchoolDefaultsService, SchoolSetupService, CloudinaryService],
})
export class SchoolsModule {}

import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { NotificationsModule } from '../notifications/notifications.module.ts';
import { TimetableController } from './timetable.controller.ts';
import { TimetableService } from './timetable.service.ts';

@Module({
  imports: [NotificationsModule],
  controllers: [TimetableController],
  providers: [TimetableService, PermissionsGuard],
  exports: [TimetableService],
})
export class TimetableModule {}

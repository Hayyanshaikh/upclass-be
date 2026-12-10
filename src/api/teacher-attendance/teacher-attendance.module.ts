import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { NotificationsModule } from '../notifications/notifications.module.ts';
import { TeacherAttendanceController } from './teacher-attendance.controller.ts';
import { TeacherAttendanceCronController } from './teacher-attendance.cron.controller.ts';
import { MarkAttendanceController } from './mark-attendance.controller.ts';
import { TeacherAttendanceService } from './teacher-attendance.service.ts';

@Module({
  imports: [NotificationsModule],
  controllers: [
    TeacherAttendanceCronController,
    TeacherAttendanceController,
    MarkAttendanceController,
  ],
  providers: [TeacherAttendanceService, PermissionsGuard],
  exports: [TeacherAttendanceService],
})
export class TeacherAttendanceModule {}

import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { NotificationsCronController } from './notifications.cron.controller.ts';
import { NotificationsController } from './notifications.controller.ts';
import { NotificationSettingsController } from './notification-settings.controller.ts';
import { NotificationsService } from './notifications.service.ts';
import { FcmPushService } from './fcm-push.service.ts';

@Module({
  controllers: [
    NotificationsCronController,
    NotificationSettingsController,
    NotificationsController,
  ],
  providers: [NotificationsService, FcmPushService, PermissionsGuard],
  exports: [NotificationsService],
})
export class NotificationsModule {}

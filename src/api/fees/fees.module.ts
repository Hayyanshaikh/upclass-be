import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { NotificationsModule } from '../notifications/notifications.module.ts';
import { FeeStructuresController } from './fee-structures.controller.ts';
import { FeeStructuresService } from './fee-structures.service.ts';
import { FeesController } from './fees.controller.ts';
import { FeesCronController } from './fees.cron.controller.ts';
import { FeesService } from './fees.service.ts';

@Module({
  imports: [NotificationsModule],
  controllers: [FeeStructuresController, FeesController, FeesCronController],
  providers: [FeeStructuresService, FeesService, PermissionsGuard],
  exports: [FeeStructuresService, FeesService],
})
export class FeesModule {}

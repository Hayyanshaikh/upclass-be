import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { WorkManagementController } from './work-management.controller.ts';
import { WorkManagementService } from './work-management.service.ts';

@Module({
  controllers: [WorkManagementController],
  providers: [WorkManagementService, PermissionsGuard],
})
export class WorkManagementModule {}

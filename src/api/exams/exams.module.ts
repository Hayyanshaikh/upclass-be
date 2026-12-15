import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { ExamsController } from './exams.controller.ts';
import { ExamsService } from './exams.service.ts';

@Module({
  controllers: [ExamsController],
  providers: [ExamsService, PermissionsGuard],
  exports: [ExamsService],
})
export class ExamsModule {}

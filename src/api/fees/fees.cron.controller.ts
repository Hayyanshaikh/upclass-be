import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { FeesService } from './fees.service.ts';
import type { CronJobResultDto } from '../notifications/notifications.service.ts';

@ApiExcludeController()
@Controller('notifications/cron')
export class FeesCronController {
  constructor(private readonly feesService: FeesService) {}

  @Get('fee-due-reminder')
  @HttpCode(HttpStatus.OK)
  dueReminder(
    @Headers('authorization') authorization?: string,
  ): Promise<CronJobResultDto> {
    this.assertCronSecret(authorization);
    return this.feesService.dueReminderDigest();
  }

  @Get('fee-overdue-digest')
  @HttpCode(HttpStatus.OK)
  overdueDigest(
    @Headers('authorization') authorization?: string,
  ): Promise<CronJobResultDto> {
    this.assertCronSecret(authorization);
    return this.feesService.overdueDigest();
  }

  private assertCronSecret(authorization?: string): void {
    const secret = process.env.CRON_SECRET?.trim();

    if (secret && authorization !== `Bearer ${secret}`) {
      throw new UnauthorizedException('Invalid cron secret.');
    }
  }
}

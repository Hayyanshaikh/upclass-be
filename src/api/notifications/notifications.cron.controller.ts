import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { NotificationsService } from './notifications.service.ts';
import type { CronJobResultDto } from './notifications.service.ts';

@ApiExcludeController()
@Controller('notifications/cron')
export class NotificationsCronController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('subscription-expiry')
  @HttpCode(HttpStatus.OK)
  subscriptionExpiry(
    @Headers('authorization') authorization?: string,
  ): Promise<CronJobResultDto> {
    this.assertCronSecret(authorization);
    return this.notificationsService.subscriptionExpiryReminders();
  }

  @Get('attendance-reminder')
  @HttpCode(HttpStatus.OK)
  attendanceReminder(
    @Headers('authorization') authorization?: string,
  ): Promise<CronJobResultDto> {
    this.assertCronSecret(authorization);
    return this.notificationsService.attendanceReminders();
  }

  @Get('term-ending')
  @HttpCode(HttpStatus.OK)
  termEnding(
    @Headers('authorization') authorization?: string,
  ): Promise<CronJobResultDto> {
    this.assertCronSecret(authorization);
    return this.notificationsService.termEndingReminders();
  }

  private assertCronSecret(authorization?: string): void {
    const secret = process.env.CRON_SECRET?.trim();

    if (secret && authorization !== `Bearer ${secret}`) {
      throw new UnauthorizedException('Invalid cron secret.');
    }
  }
}

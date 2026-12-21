import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { NotificationsService } from './notifications.service.ts';
import { UpdateNotificationSettingsDto } from './dto/update-notification-settings.dto.ts';
import { NotificationSettingResponseDto } from './dto/notification-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import { NOTIFICATION_SETTING_PERMISSIONS } from './entities/notification-setting.permission.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';

@ApiTags('Notification Settings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('notification-settings')
export class NotificationSettingsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Permissions(NOTIFICATION_SETTING_PERMISSIONS.VIEW)
  @Get()
  @ApiOperation({ summary: 'Get notification settings for the school' })
  @ApiOkResponse({
    description: 'Notification settings retrieved successfully',
    type: NotificationSettingResponseDto,
  })
  findOne(
    @Req() req: AuthenticatedRequest,
  ): Promise<NotificationSettingResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.notificationsService.findSettings(schoolId);
  }

  @Permissions(NOTIFICATION_SETTING_PERMISSIONS.EDIT)
  @Patch()
  @ApiOperation({ summary: 'Update notification settings' })
  @ApiOkResponse({
    description: 'Notification settings updated successfully',
    type: NotificationSettingResponseDto,
  })
  update(
    @Body() dto: UpdateNotificationSettingsDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<NotificationSettingResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.notificationsService.updateSettings(dto, schoolId);
  }
}

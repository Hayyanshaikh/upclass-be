import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { NotificationsService } from './notifications.service.ts';
import { FindNotificationsQueryDto } from './dto/find-notifications-query.dto.ts';
import {
  NotificationFindOneResponseDto,
  NotificationMarkAllResponseDto,
  NotificationUnreadCountResponseDto,
  NotificationsResponseDto,
} from './dto/notification-response.dto.ts';
import {
  FcmDeviceDeleteResponseDto,
  FcmDeviceResponseDto,
  RegisterDeviceTokenDto,
} from './dto/device-token.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List notifications of the current user' })
  @ApiOkResponse({
    description: 'Notifications retrieved successfully',
    type: NotificationsResponseDto,
  })
  findAll(
    @Query() query: FindNotificationsQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<NotificationsResponseDto> {
    return this.notificationsService.findAll(req.user.id, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count of the current user' })
  @ApiOkResponse({
    description: 'Unread notification count retrieved successfully',
    type: NotificationUnreadCountResponseDto,
  })
  unreadCount(
    @Req() req: AuthenticatedRequest,
  ): Promise<NotificationUnreadCountResponseDto> {
    return this.notificationsService.unreadCount(req.user.id);
  }

  @Post('devices')
  @ApiOperation({ summary: 'Register an FCM device token for the current user' })
  @ApiOkResponse({
    description: 'Device registered successfully',
    type: FcmDeviceResponseDto,
  })
  registerDevice(
    @Body() dto: RegisterDeviceTokenDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FcmDeviceResponseDto> {
    return this.notificationsService.registerDevice(req.user.id, dto);
  }

  @Delete('devices/:token')
  @ApiOperation({ summary: 'Remove an FCM device token of the current user' })
  @ApiOkResponse({
    description: 'Device unregistered successfully',
    type: FcmDeviceDeleteResponseDto,
  })
  unregisterDevice(
    @Param('token') token: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<FcmDeviceDeleteResponseDto> {
    return this.notificationsService.unregisterDevice(req.user.id, token);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications of the current user as read' })
  @ApiOkResponse({
    description: 'All notifications marked as read',
    type: NotificationMarkAllResponseDto,
  })
  markAllRead(
    @Req() req: AuthenticatedRequest,
  ): Promise<NotificationMarkAllResponseDto> {
    return this.notificationsService.markAllRead(req.user.id);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  @ApiOkResponse({
    description: 'Notification marked as read',
    type: NotificationFindOneResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  markRead(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<NotificationFindOneResponseDto> {
    return this.notificationsService.markRead(id, req.user.id);
  }
}

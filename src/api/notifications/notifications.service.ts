import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import { FindNotificationsQueryDto } from './dto/find-notifications-query.dto.ts';
import {
  NotificationFindOneResponseDto,
  NotificationMarkAllResponseDto,
  NotificationUnreadCountResponseDto,
  NotificationsResponseDto,
} from './dto/notification-response.dto.ts';

export type CreateNotificationPayload = {
  schoolId?: string | null;
  type: string;
  title: string;
  message: string;
  linkUrl?: string | null;
};

export type NotificationWriter = {
  notification: {
    createMany: (
      args: Prisma.NotificationCreateManyArgs,
    ) => Promise<{ count: number }>;
  };
};

const MAX_PAGE_SIZE = 50;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    userId: string,
    query: FindNotificationsQueryDto,
  ): Promise<NotificationsResponseDto> {
    const limit = Math.min(query.limit ?? 20, MAX_PAGE_SIZE);
    const offset = query.offset ?? 0;
    const unreadOnly = query.status === 'UNREAD';
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(unreadOnly ? { readAt: null } : {}),
    };

    const [data, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);

    return {
      statusCode: HttpStatus.OK,
      message: 'Notifications retrieved successfully.',
      data,
      total,
      unreadCount,
    };
  }

  async unreadCount(userId: string): Promise<NotificationUnreadCountResponseDto> {
    const count = await this.prisma.notification.count({
      where: { userId, readAt: null },
    });

    return {
      statusCode: HttpStatus.OK,
      message: 'Unread notification count retrieved successfully.',
      data: { count },
    };
  }

  async markRead(
    id: string,
    userId: string,
  ): Promise<NotificationFindOneResponseDto> {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });

    if (!notification) {
      throw new NotFoundException(
        `Notification with ID "${id}" was not found.`,
      );
    }

    const updated = notification.readAt
      ? notification
      : await this.prisma.notification.update({
          where: { id },
          data: { readAt: new Date() },
        });

    return {
      statusCode: HttpStatus.OK,
      message: 'Notification marked as read.',
      data: updated,
    };
  }

  async markAllRead(userId: string): Promise<NotificationMarkAllResponseDto> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });

    return {
      statusCode: HttpStatus.OK,
      message: 'All notifications marked as read.',
      data: { count: result.count },
    };
  }

  async notify(
    writer: NotificationWriter,
    userIds: string[],
    payload: CreateNotificationPayload,
  ): Promise<void> {
    const recipients = [...new Set(userIds.filter(Boolean))];

    if (recipients.length === 0) return;

    await writer.notification.createMany({
      data: recipients.map((userId) => ({
        userId,
        schoolId: payload.schoolId ?? null,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        linkUrl: payload.linkUrl ?? null,
      })),
    });
  }

  async leaveReviewerIds(schoolId: string): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: {
        schoolId,
        isActive: true,
        role: {
          permissions: {
            some: { permission: { key: 'leave_requests.edit' } },
          },
        },
      },
      select: { id: true },
    });

    return users.map((user) => user.id);
  }
}

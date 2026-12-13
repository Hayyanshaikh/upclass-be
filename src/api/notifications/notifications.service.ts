import {
  BadRequestException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import { FindNotificationsQueryDto } from './dto/find-notifications-query.dto.ts';
import {
  NotificationFindOneResponseDto,
  NotificationMarkAllResponseDto,
  NotificationSettingResponseDto,
  NotificationUnreadCountResponseDto,
  NotificationsResponseDto,
} from './dto/notification-response.dto.ts';
import { UpdateNotificationSettingsDto } from './dto/update-notification-settings.dto.ts';
import {
  FcmDeviceDeleteResponseDto,
  FcmDeviceResponseDto,
  RegisterDeviceTokenDto,
} from './dto/device-token.dto.ts';
import { FcmPushService } from './fcm-push.service.ts';

export type NotificationEvent =
  | 'leave_request.created'
  | 'leave_request.approved'
  | 'leave_request.rejected'
  | 'leave_request.cancelled'
  | 'timetable.created'
  | 'timetable.updated'
  | 'timetable.removed'
  | 'attendance.reminder'
  | 'attendance.auto_absent'
  | 'subscription.requested'
  | 'subscription.approved'
  | 'subscription.rejected'
  | 'subscription.assigned'
  | 'subscription.expiring'
  | 'subscription.expired'
  | 'academic_term.ending'
  | 'school.created'
  | 'fee.payment_received'
  | 'fee.payment_deleted'
  | 'fee.structure_created'
  | 'fee.structure_updated'
  | 'fee.due_reminder'
  | 'fee.overdue_digest';

export type CreateNotificationPayload = {
  schoolId?: string | null;
  type: string;
  title: string;
  message: string;
  linkUrl?: string | null;
};

export type NotifyOptions = {
  dedupeKey?: string;
};

export type CronJobResultDto = {
  statusCode: number;
  message: string;
  data: { notified: number };
};

type SettingToggle =
  | 'leaveCreated'
  | 'leaveDecision'
  | 'timetableChange'
  | 'attendanceReminder'
  | 'autoAbsentDigest'
  | 'subscriptionExpiry'
  | 'academicTermReminder'
  | 'feePayment'
  | 'feeStructureChange'
  | 'feeDueReminder'
  | 'feeOverdueDigest';

const EVENT_SETTING: Record<NotificationEvent, SettingToggle | null> = {
  'leave_request.created': 'leaveCreated',
  'leave_request.cancelled': 'leaveCreated',
  'leave_request.approved': 'leaveDecision',
  'leave_request.rejected': 'leaveDecision',
  'timetable.created': 'timetableChange',
  'timetable.updated': 'timetableChange',
  'timetable.removed': 'timetableChange',
  'attendance.reminder': 'attendanceReminder',
  'attendance.auto_absent': 'autoAbsentDigest',
  'subscription.requested': 'subscriptionExpiry',
  'subscription.approved': 'subscriptionExpiry',
  'subscription.rejected': 'subscriptionExpiry',
  'subscription.assigned': 'subscriptionExpiry',
  'subscription.expiring': 'subscriptionExpiry',
  'subscription.expired': 'subscriptionExpiry',
  'academic_term.ending': 'academicTermReminder',
  'school.created': null,
  'fee.payment_received': 'feePayment',
  'fee.payment_deleted': 'feePayment',
  'fee.structure_created': 'feeStructureChange',
  'fee.structure_updated': 'feeStructureChange',
  'fee.due_reminder': 'feeDueReminder',
  'fee.overdue_digest': 'feeOverdueDigest',
};

const SETTING_FIELDS: SettingToggle[] = [
  'leaveCreated',
  'leaveDecision',
  'timetableChange',
  'attendanceReminder',
  'autoAbsentDigest',
  'subscriptionExpiry',
  'academicTermReminder',
  'feePayment',
  'feeStructureChange',
  'feeDueReminder',
  'feeOverdueDigest',
];

const MAX_PAGE_SIZE = 50;
const EXPIRY_WARNING_DAYS = [30, 15, 7, 3, 1, 0];
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_NAMES = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];
const DEFAULT_WORKING_DAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pushService: FcmPushService,
  ) {}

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

  // Event-based delivery: honours the school's notification settings and
  // deduplicates retries (cron jobs pass a dedupeKey). Push delivery is
  // best-effort and never blocks the caller.
  async notify(
    event: NotificationEvent,
    userIds: string[],
    payload: CreateNotificationPayload,
    options?: NotifyOptions,
  ): Promise<void> {
    const recipients = [...new Set(userIds.filter(Boolean))];

    if (recipients.length === 0) return;

    const schoolId = payload.schoolId ?? null;
    const settingField = EVENT_SETTING[event];
    let pushEnabled = true;

    if (schoolId && settingField) {
      const settings = await this.getSettings(schoolId);

      if (!settings[settingField]) return;

      pushEnabled = settings.pushEnabled;
    }

    await this.prisma.notification.createMany({
      data: recipients.map((userId) => ({
        userId,
        schoolId,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        linkUrl: payload.linkUrl ?? null,
        dedupeKey: options?.dedupeKey ?? null,
      })),
      skipDuplicates: true,
    });

    if (pushEnabled) {
      try {
        await this.pushService.sendToUsers(recipients, {
          title: payload.title,
          body: payload.message,
          linkUrl: payload.linkUrl ?? null,
        });
      } catch {
        // Push is best-effort: in-app delivery already succeeded.
      }
    }
  }

  async findSettings(schoolId: string): Promise<NotificationSettingResponseDto> {
    if (!schoolId?.trim()) {
      throw new BadRequestException('School context is required.');
    }

    const settings = await this.getSettings(schoolId.trim());

    return {
      statusCode: HttpStatus.OK,
      message: 'Notification settings retrieved successfully.',
      data: settings,
    };
  }

  async updateSettings(
    dto: UpdateNotificationSettingsDto,
    schoolId: string,
  ): Promise<NotificationSettingResponseDto> {
    const id = schoolId?.trim();

    if (!id) {
      throw new BadRequestException('School context is required.');
    }

    await this.getSettings(id);

    const data: Prisma.NotificationSettingUpdateInput = {};

    if (dto.pushEnabled !== undefined) data.pushEnabled = dto.pushEnabled;
    if (dto.emailEnabled !== undefined) data.emailEnabled = dto.emailEnabled;
    if (dto.smsEnabled !== undefined) data.smsEnabled = dto.smsEnabled;
    for (const field of SETTING_FIELDS) {
      if (dto[field] !== undefined) data[field] = dto[field];
    }

    const settings = await this.prisma.notificationSetting.update({
      where: { schoolId: id },
      data,
    });

    return {
      statusCode: HttpStatus.OK,
      message: 'Notification settings updated successfully.',
      data: settings,
    };
  }

  async registerDevice(
    userId: string,
    dto: RegisterDeviceTokenDto,
  ): Promise<FcmDeviceResponseDto> {
    const token = dto.token.trim();
    const userAgent = dto.userAgent?.trim() ?? null;

    const device = await this.prisma.fcmToken.upsert({
      where: { token },
      update: { userId, userAgent, lastSeenAt: new Date() },
      create: { userId, token, userAgent },
    });

    return {
      statusCode: HttpStatus.OK,
      message: 'Device registered successfully.',
      data: device,
    };
  }

  async unregisterDevice(
    userId: string,
    token: string,
  ): Promise<FcmDeviceDeleteResponseDto> {
    const result = await this.prisma.fcmToken.deleteMany({
      where: { token, userId },
    });

    return {
      statusCode: HttpStatus.OK,
      message: 'Device unregistered successfully.',
      data: { count: result.count },
    };
  }

  async usersWithPermission(
    schoolId: string,
    permissionKey: string,
  ): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: {
        schoolId,
        isActive: true,
        role: {
          permissions: {
            some: { permission: { key: permissionKey } },
          },
        },
      },
      select: { id: true },
    });

    return users.map((user) => user.id);
  }

  async leaveReviewerIds(schoolId: string): Promise<string[]> {
    return this.usersWithPermission(schoolId, 'leave_requests.edit');
  }

  async superAdminUserIds(): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: {
        schoolId: null,
        isActive: true,
        role: { slug: 'super_admin' },
      },
      select: { id: true },
    });

    return users.map((user) => user.id);
  }

  async subscriptionExpiryReminders(): Promise<CronJobResultDto> {
    const now = new Date();
    const horizon = new Date(now.getTime() + 30 * DAY_MS);

    const subscriptions = await this.prisma.schoolSubscription.findMany({
      where: {
        status: { in: ['ACTIVE', 'TRIAL'] },
        endDate: { lte: horizon },
      },
      include: { plan: { select: { name: true } } },
    });

    let notified = 0;

    for (const subscription of subscriptions) {
      const daysLeft = Math.ceil(
        (subscription.endDate.getTime() - now.getTime()) / DAY_MS,
      );
      const expired = daysLeft < 0;

      if (!expired && !EXPIRY_WARNING_DAYS.includes(daysLeft)) continue;

      const administrators = await this.usersWithPermission(
        subscription.schoolId,
        'subscriptions.view',
      );

      if (administrators.length === 0) continue;

      const endLabel = this.formatDateLabel(subscription.endDate);
      const message = expired
        ? `Your ${subscription.plan.name} plan expired on ${endLabel}.`
        : daysLeft === 0
          ? `Your ${subscription.plan.name} plan expires today.`
          : `Your ${subscription.plan.name} plan expires in ${daysLeft} day${
              daysLeft === 1 ? '' : 's'
            } on ${endLabel}.`;

      await this.notify(
        expired ? 'subscription.expired' : 'subscription.expiring',
        administrators,
        {
          schoolId: subscription.schoolId,
          type: expired ? 'subscription.expired' : 'subscription.expiring',
          title: expired ? 'Subscription expired' : 'Subscription expiring',
          message,
          linkUrl: '/my-plan',
        },
        {
          dedupeKey: `${
            expired ? 'plan_expired' : 'plan_expiry'
          }:${subscription.id}:${this.dateKey(subscription.endDate)}`,
        },
      );

      notified += administrators.length;
    }

    return {
      statusCode: HttpStatus.OK,
      message: 'Subscription expiry reminders processed.',
      data: { notified },
    };
  }

  async attendanceReminders(): Promise<CronJobResultDto> {
    const now = new Date();
    const today = this.startOfUtcDay(now);
    const dayName = WEEKDAY_NAMES[now.getUTCDay()];
    const dateKey = this.dateKey(today);

    const schools = await this.prisma.school.findMany({
      where: { isActive: true },
      select: { id: true, workingDays: true },
    });

    let notified = 0;

    for (const school of schools) {
      const workingDays = new Set(
        school.workingDays.length
          ? school.workingDays.map((day) => day.toUpperCase())
          : DEFAULT_WORKING_DAYS,
      );

      if (!workingDays.has(dayName)) continue;

      const teachers = await this.prisma.teacher.findMany({
        where: { schoolId: school.id, isActive: true },
        select: { id: true, joiningDate: true, createdAt: true },
      });

      const activeTeacherIds = teachers
        .filter(
          (teacher) =>
            this.startOfUtcDay(teacher.joiningDate ?? teacher.createdAt) <=
            today,
        )
        .map((teacher) => teacher.id);

      if (activeTeacherIds.length === 0) continue;

      const marked = await this.prisma.teacherAttendance.count({
        where: {
          schoolId: school.id,
          date: today,
          teacherId: { in: activeTeacherIds },
        },
      });

      const unmarked = activeTeacherIds.length - marked;

      if (unmarked <= 0) continue;

      const administrators = await this.usersWithPermission(
        school.id,
        'teacher_attendance.view',
      );

      if (administrators.length === 0) continue;

      await this.notify(
        'attendance.reminder',
        administrators,
        {
          schoolId: school.id,
          type: 'attendance.reminder',
          title: 'Attendance not marked',
          message: `${unmarked} teacher${
            unmarked === 1 ? ' is' : 's are'
          } not marked for today's attendance.`,
          linkUrl: '/teacher-attendance',
        },
        { dedupeKey: `attendance_digest:${school.id}:${dateKey}` },
      );

      notified += administrators.length;
    }

    return {
      statusCode: HttpStatus.OK,
      message: 'Attendance reminders processed.',
      data: { notified },
    };
  }

  async termEndingReminders(): Promise<CronJobResultDto> {
    const now = new Date();
    const today = this.startOfUtcDay(now);
    const horizon = new Date(today.getTime() + 7 * DAY_MS);

    const [terms, years] = await Promise.all([
      this.prisma.academicYearTerm.findMany({
        where: { endDate: { gte: today, lte: horizon } },
        select: {
          id: true,
          endDate: true,
          academicTerm: { select: { name: true, schoolId: true } },
          academicYear: { select: { year: true } },
        },
      }),
      this.prisma.academicYear.findMany({
        where: { endDate: { gte: today, lte: horizon } },
        select: { id: true, year: true, endDate: true, schoolId: true },
      }),
    ]);

    let notified = 0;

    for (const term of terms) {
      const administrators = await this.usersWithPermission(
        term.academicTerm.schoolId,
        'academic_terms.view',
      );

      if (administrators.length === 0) continue;

      await this.notify(
        'academic_term.ending',
        administrators,
        {
          schoolId: term.academicTerm.schoolId,
          type: 'academic_term.ending',
          title: 'Academic term ending soon',
          message: `${term.academicTerm.name} (${term.academicYear.year}) ends on ${this.formatDateLabel(term.endDate)}.`,
          linkUrl: '/settings?tab=academic-terms',
        },
        { dedupeKey: `term_ending:${term.id}` },
      );

      notified += administrators.length;
    }

    for (const year of years) {
      const administrators = await this.usersWithPermission(
        year.schoolId,
        'academic_terms.view',
      );

      if (administrators.length === 0) continue;

      await this.notify(
        'academic_term.ending',
        administrators,
        {
          schoolId: year.schoolId,
          type: 'academic_term.ending',
          title: 'Academic year ending soon',
          message: `Academic year ${year.year} ends on ${this.formatDateLabel(year.endDate)}.`,
          linkUrl: '/settings?tab=academic-years',
        },
        { dedupeKey: `year_ending:${year.id}` },
      );

      notified += administrators.length;
    }

    return {
      statusCode: HttpStatus.OK,
      message: 'Academic term reminders processed.',
      data: { notified },
    };
  }

  private getSettings(schoolId: string) {
    return this.prisma.notificationSetting.upsert({
      where: { schoolId },
      update: {},
      create: { schoolId },
    });
  }

  private startOfUtcDay(date: Date): Date {
    return new Date(
      Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate(),
      ),
    );
  }

  private dateKey(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private formatDateLabel(date: Date): string {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  }
}

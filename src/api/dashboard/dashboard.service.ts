import {
  BadRequestException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { WeekDay } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import { FeesService } from '../fees/fees.service.ts';
import { FEES_PERMISSIONS } from '../fees/entities/fees.permission.ts';
import {
  DashboardRange,
  FindDashboardOverviewQueryDto,
} from './dto/dashboard-overview-query.dto.ts';
import {
  DashboardActivityDto,
  DashboardChartPointDto,
  DashboardOverviewResponseDto,
} from './dto/dashboard-overview-response.dto.ts';
import {
  FindPlatformDashboardQueryDto,
  PlatformDashboardRange,
} from './dto/platform-dashboard-query.dto.ts';
import {
  PlatformActivityDto,
  PlatformDashboardResponseDto,
} from './dto/platform-dashboard-response.dto.ts';

const PK_TIMEZONE = 'Asia/Karachi';

const LEAVE_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

const REQUEST_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

type GrowthBucket = {
  label: string;
  fromKey: string;
  toKey: string;
};

type Bucket = {
  label: string;
  start: Date;
  end: Date;
};

type AttendanceGroup = {
  date: Date;
  status: string;
  _count: { _all: number };
};

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly feesService: FeesService,
  ) {}

  async overview(
    query: FindDashboardOverviewQueryDto,
    schoolId: string,
    roleId?: string,
  ): Promise<DashboardOverviewResponseDto> {
    if (!schoolId?.trim()) {
      throw new BadRequestException('School context is required.');
    }

    try {
      const range: DashboardRange = query.range ?? 'week';
      const today = this.toUtcDate(this.pkDateString(new Date()));
      const start =
        range === 'today'
          ? today
          : range === 'week'
            ? this.addDays(today, -6)
            : this.addDays(today, -29);
      const buckets = this.buildBuckets(range, today);

      const [
        students,
        teachers,
        classes,
        subjects,
        sections,
        pendingLeaveRequests,
        studentAttendanceGroups,
        teacherAttendanceGroups,
        classesWithStudents,
        markedClasses,
        studentClassGroups,
        academicTerm,
        todayStudentLeaves,
        feePermissionCount,
      ] = await Promise.all([
        this.prisma.student.count({
          where: { schoolId, status: 'ACTIVE' },
        }),
        this.prisma.teacher.count({
          where: { schoolId, isActive: true },
        }),
        this.prisma.class.count({
          where: { schoolId, status: 'ACTIVE' },
        }),
        this.prisma.subject.count({
          where: { schoolId, status: 'ACTIVE' },
        }),
        this.prisma.section.count({
          where: { schoolId, status: 'ACTIVE' },
        }),
        this.prisma.leaveRequest.count({
          where: { schoolId, status: 'PENDING' },
        }),
        this.prisma.studentAttendance.groupBy({
          by: ['date', 'status'],
          where: { schoolId, date: { gte: start, lte: today } },
          _count: { _all: true },
        }),
        this.prisma.teacherAttendance.groupBy({
          by: ['date', 'status'],
          where: { schoolId, date: { gte: start, lte: today } },
          _count: { _all: true },
        }),
        this.prisma.class.findMany({
          where: {
            schoolId,
            status: 'ACTIVE',
            students: { some: { status: 'ACTIVE' } },
          },
          select: { id: true },
        }),
        this.prisma.studentAttendance.findMany({
          where: { schoolId, date: today },
          select: { classId: true },
          distinct: ['classId'],
        }),
        this.prisma.student.groupBy({
          by: ['classId'],
          where: { schoolId, status: 'ACTIVE' },
          _count: { _all: true },
        }),
        this.prisma.academicTerm.findFirst({
          where: { schoolId },
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          select: { id: true },
        }),
        this.prisma.studentAttendance.count({
          where: { schoolId, date: today, status: 'LEAVE' },
        }),
        roleId
          ? this.prisma.rolePermission.count({
              where: {
                roleId,
                permission: { key: FEES_PERMISSIONS.VIEW },
              },
            })
          : Promise.resolve(0),
      ]);

      const markedClassIds = new Set(markedClasses.map(({ classId }) => classId));
      const attendanceNotMarked = classesWithStudents.filter(
        ({ id }) => !markedClassIds.has(id),
      ).length;

      const classIds = studentClassGroups.map(({ classId }) => classId);
      const classNames =
        classIds.length > 0
          ? await this.prisma.class.findMany({
              where: { id: { in: classIds } },
              select: { id: true, name: true },
            })
          : [];
      const classNameById = new Map(
        classNames.map(({ id, name }) => [id, name]),
      );

      const classDistribution = studentClassGroups
        .map((group) => ({
          label: classNameById.get(group.classId) ?? 'Class',
          value: group._count._all,
        }))
        .sort((first, second) =>
          first.label.localeCompare(second.label, undefined, { numeric: true }),
        );

      const todayTimetable = academicTerm
        ? await this.todayTimetable(schoolId, academicTerm.id)
        : [];

      const recentActivities = await this.recentActivities(schoolId);

      const fees = feePermissionCount > 0 ? await this.feeSummary(schoolId) : null;

      return {
        statusCode: HttpStatus.OK,
        message: 'Dashboard overview retrieved successfully.',
        data: {
          stats: {
            students,
            teachers,
            classes,
            subjects,
            sections,
            studentAttendancePercent: this.percentOf(studentAttendanceGroups),
            teacherAttendancePercent: this.percentOf(teacherAttendanceGroups),
            pendingLeaveRequests,
          },
          attendance: {
            student: this.toChartPoints(studentAttendanceGroups, buckets),
            teacher: this.toChartPoints(teacherAttendanceGroups, buckets),
          },
          pendingTasks: {
            studentLeaves: todayStudentLeaves,
            teacherLeaves: pendingLeaveRequests,
            attendanceNotMarked,
          },
          fees,
          classDistribution,
          todayTimetable,
          recentActivities,
        },
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      console.error('DASHBOARD OVERVIEW ERROR:', error);

      throw new InternalServerErrorException(
        'Failed to load dashboard overview.',
      );
    }
  }

  async platformOverview(
    query: FindPlatformDashboardQueryDto,
  ): Promise<PlatformDashboardResponseDto> {
    try {
      const range: PlatformDashboardRange = query.range ?? 'month';
      const now = new Date();
      const todayKey = this.pkDateString(now);
      const todayDate = this.toUtcDate(todayKey);
      const activeStatuses = ['ACTIVE', 'TRIAL', 'GRACE'] as const;
      const expiringEnd = this.addDays(todayDate, 15);
      const expiredWhere = {
        OR: [
          { status: 'EXPIRED' as const },
          {
            status: { in: [...activeStatuses] },
            endDate: { lt: todayDate },
          },
        ],
      };

      const [
        totalSchools,
        activeSchools,
        totalUsers,
        totalPlans,
        pendingRequests,
        activeSubscriptions,
        rejectedRequests,
        expiredSubscriptions,
        expiringSoon,
        expiringIn7Days,
        expiringIn15Days,
        expiryRows,
        createdSchools,
        baselineSchools,
        requestRows,
        approvalRows,
        planRows,
        userRows,
      ] = await Promise.all([
        this.prisma.school.count(),
        this.prisma.school.count({ where: { isActive: true } }),
        this.prisma.user.count(),
        this.prisma.plan.count(),
        this.prisma.subscriptionRequest.count({ where: { status: 'PENDING' } }),
        this.prisma.schoolSubscription.count({ where: { status: 'ACTIVE' } }),
        this.prisma.subscriptionRequest.count({
          where: { status: 'REJECTED' },
        }),
        this.prisma.schoolSubscription.count({ where: expiredWhere }),
        this.prisma.schoolSubscription.count({
          where: {
            status: { in: [...activeStatuses] },
            endDate: { gte: todayDate, lte: expiringEnd },
          },
        }),
        this.prisma.schoolSubscription.count({
          where: {
            status: { in: [...activeStatuses] },
            endDate: { gte: todayDate, lte: this.addDays(todayDate, 7) },
          },
        }),
        this.prisma.schoolSubscription.count({
          where: {
            status: { in: [...activeStatuses] },
            endDate: {
              gte: this.addDays(todayDate, 8),
              lte: expiringEnd,
            },
          },
        }),
        this.prisma.schoolSubscription.findMany({
          where: {
            status: { in: [...activeStatuses, 'EXPIRED'] },
            endDate: { lte: expiringEnd },
          },
          orderBy: { endDate: 'asc' },
          take: 8,
          select: {
            id: true,
            endDate: true,
            school: { select: { name: true } },
            plan: { select: { name: true } },
          },
        }),
        this.prisma.school.findMany({
          where: {
            createdAt: { gte: this.platformRangeStart(range, now), lte: now },
          },
          select: { createdAt: true },
        }),
        this.prisma.school.count({
          where: { createdAt: { lt: this.platformRangeStart(range, now) } },
        }),
        this.prisma.subscriptionRequest.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            id: true,
            status: true,
            createdAt: true,
            school: { select: { name: true } },
            plan: { select: { name: true } },
          },
        }),
        this.prisma.subscriptionRequest.findMany({
          where: { status: { in: ['APPROVED', 'REJECTED'] }, reviewedAt: { not: null } },
          orderBy: { reviewedAt: 'desc' },
          take: 5,
          select: {
            id: true,
            status: true,
            createdAt: true,
            reviewedAt: true,
            school: { select: { name: true } },
            plan: { select: { name: true } },
          },
        }),
        this.prisma.plan.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, name: true, createdAt: true },
        }),
        this.prisma.user.findMany({
          where: { isSystem: false, schoolId: null },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, name: true, createdAt: true },
        }),
      ]);

      const growthBuckets = this.buildPlatformBuckets(range, now);
      const registrationCounts = growthBuckets.map(() => 0);

      for (const school of createdSchools) {
        const key =
          range === 'year'
            ? this.pkMonthKey(school.createdAt)
            : this.pkDateString(school.createdAt);
        const index = growthBuckets.findIndex(
          (bucket) => key >= bucket.fromKey && key <= bucket.toKey,
        );

        if (index >= 0) {
          registrationCounts[index] += 1;
        }
      }

      let runningTotal = baselineSchools;
      const growth = growthBuckets.map((bucket, index) => {
        runningTotal += registrationCounts[index];

        return {
          label: bucket.label,
          registrations: registrationCounts[index],
          totalSchools: runningTotal,
        };
      });

      const expiryAlerts = expiryRows.map((row) => ({
        id: row.id,
        schoolName: row.school.name,
        planName: row.plan.name,
        endDate: row.endDate.toISOString(),
        daysRemaining: Math.round(
          (row.endDate.getTime() - todayDate.getTime()) / 86_400_000,
        ),
      }));

      const activities: PlatformActivityDto[] = [
        ...requestRows.map((request) => ({
          id: `request-${request.id}`,
          type: 'request' as const,
          title: `Subscription request — ${request.school.name}`,
          description: `${request.plan.name} · ${REQUEST_STATUS_LABELS[request.status] ?? request.status}`,
          date: request.createdAt.toISOString(),
        })),
        ...approvalRows.map((request) => ({
          id: `approval-${request.id}`,
          type: 'approval' as const,
          title: `Request ${request.status === 'APPROVED' ? 'approved' : 'rejected'} — ${request.school.name}`,
          description: `${request.plan.name} · Request reviewed.`,
          date: (request.reviewedAt ?? request.createdAt).toISOString(),
        })),
        ...planRows.map((plan) => ({
          id: `plan-${plan.id}`,
          type: 'plan' as const,
          title: `Plan created — ${plan.name}`,
          description: 'A new subscription plan is available.',
          date: plan.createdAt.toISOString(),
        })),
        ...userRows.map((user) => ({
          id: `user-${user.id}`,
          type: 'user' as const,
          title: `Platform user created — ${user.name}`,
          description: 'A new platform user account was created.',
          date: user.createdAt.toISOString(),
        })),
      ]
        .sort((first, second) => second.date.localeCompare(first.date))
        .slice(0, 10);

      return {
        statusCode: HttpStatus.OK,
        message: 'Platform dashboard retrieved successfully.',
        data: {
          stats: {
            totalSchools,
            activeSchools,
            totalUsers,
            totalPlans,
            pendingRequests,
            expiredSubscriptions,
          },
          subscriptionOverview: {
            active: activeSubscriptions,
            pending: pendingRequests,
            expired: expiredSubscriptions,
            rejected: rejectedRequests,
            expiringSoon,
          },
          growth,
          expiryAlerts: {
            in7Days: expiringIn7Days,
            in15Days: expiringIn15Days,
            expired: expiredSubscriptions,
            items: expiryAlerts,
          },
          recentActivities: activities,
        },
      };
    } catch (error) {
      console.error('PLATFORM DASHBOARD ERROR:', error);

      throw new InternalServerErrorException(
        'Failed to load platform dashboard.',
      );
    }
  }

  private buildPlatformBuckets(
    range: PlatformDashboardRange,
    now: Date,
  ): GrowthBucket[] {
    const todayKey = this.pkDateString(now);
    const today = this.toUtcDate(todayKey);

    if (range === 'today') {
      return [{ label: 'Today', fromKey: todayKey, toKey: todayKey }];
    }

    if (range === 'week') {
      return Array.from({ length: 7 }, (_, index) => {
        const day = this.addDays(today, index - 6);

        return {
          label: this.weekdayShort(day),
          fromKey: this.pkDateString(day),
          toKey: this.pkDateString(day),
        };
      });
    }

    if (range === 'month') {
      return Array.from({ length: 5 }, (_, index) => {
        const end = this.addDays(today, -6 * (4 - index));
        const start = this.addDays(end, -5);

        return {
          label: this.shortDate(start),
          fromKey: this.pkDateString(start),
          toKey: this.pkDateString(end),
        };
      });
    }

    const [year, month] = todayKey.split('-').map(Number);

    return Array.from({ length: month }, (_, index) => {
      const monthNumber = index + 1;
      const key = `${year}-${String(monthNumber).padStart(2, '0')}`;

      return {
        label: this.monthShort(year, monthNumber),
        fromKey: key,
        toKey: key,
      };
    });
  }

  private platformRangeStart(range: PlatformDashboardRange, now: Date): Date {
    const todayKey = this.pkDateString(now);
    const todayStart = new Date(`${todayKey}T00:00:00+05:00`);

    if (range === 'today') {
      return todayStart;
    }

    if (range === 'week') {
      return new Date(todayStart.getTime() - 6 * 86_400_000);
    }

    if (range === 'month') {
      return new Date(todayStart.getTime() - 29 * 86_400_000);
    }

    return new Date(`${todayKey.slice(0, 4)}-01-01T00:00:00+05:00`);
  }

  private pkMonthKey(date: Date): string {
    return this.pkDateString(date).slice(0, 7);
  }

  private monthShort(year: number, month: number): string {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      month: 'short',
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  }

  private async feeSummary(schoolId: string) {
    try {
      return await this.feesService.dashboardSummary(schoolId);
    } catch (error) {
      console.error('DASHBOARD FEES SUMMARY ERROR:', error);
      return null;
    }
  }

  private async todayTimetable(schoolId: string, academicTermId: string) {
    const weekday = this.pkWeekday() as WeekDay;

    const entries = await this.prisma.timetableEntry.findMany({
      where: { schoolId, academicTermId, day: weekday },
      include: {
        period: { select: { startTime: true, sortOrder: true } },
        subject: { select: { name: true } },
        teacher: { select: { firstName: true, lastName: true } },
        classSection: {
          select: {
            room: true,
            class: { select: { name: true } },
            section: { select: { name: true } },
          },
        },
      },
      orderBy: { period: { sortOrder: 'asc' } },
      take: 12,
    });

    return entries.map((entry) => ({
      id: entry.id,
      time: entry.period.startTime,
      className: `${entry.classSection.class.name} - ${entry.classSection.section.name}`,
      subject: entry.subject.name,
      teacher: [entry.teacher.firstName, entry.teacher.lastName]
        .filter(Boolean)
        .join(' '),
      room: entry.classSection.room,
    }));
  }

  private async recentActivities(
    schoolId: string,
  ): Promise<DashboardActivityDto[]> {
    const [admissions, leaveRequests, attendanceRows] = await Promise.all([
      this.prisma.student.findMany({
        where: { schoolId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          createdAt: true,
          class: { select: { name: true } },
        },
      }),
      this.prisma.leaveRequest.findMany({
        where: { schoolId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          status: true,
          createdAt: true,
          teacher: { select: { firstName: true, lastName: true } },
        },
      }),
      this.prisma.studentAttendance.findMany({
        where: { schoolId },
        orderBy: { updatedAt: 'desc' },
        take: 50,
        select: {
          classId: true,
          updatedAt: true,
          class: { select: { name: true } },
        },
      }),
    ]);

    const activities: DashboardActivityDto[] = [
      ...admissions.map((student) => ({
        id: `admission-${student.id}`,
        type: 'admission' as const,
        title: `New admission — ${[student.firstName, student.lastName].filter(Boolean).join(' ')}`,
        description: `Admitted to ${student.class.name}.`,
        date: student.createdAt.toISOString(),
      })),
      ...leaveRequests.map((request) => ({
        id: `leave-${request.id}`,
        type: 'leave' as const,
        title: `Leave request — ${[request.teacher.firstName, request.teacher.lastName].filter(Boolean).join(' ')}`,
        description: `${LEAVE_STATUS_LABELS[request.status] ?? request.status} leave request received.`,
        date: request.createdAt.toISOString(),
      })),
    ];

    const seenClassIds = new Set<string>();
    for (const row of attendanceRows) {
      if (seenClassIds.has(row.classId)) continue;

      seenClassIds.add(row.classId);
      activities.push({
        id: `attendance-${row.classId}`,
        type: 'attendance',
        title: `Attendance updated — ${row.class.name}`,
        description: 'Student attendance was marked or updated.',
        date: row.updatedAt.toISOString(),
      });

      if (seenClassIds.size === 3) break;
    }

    return activities
      .sort((first, second) => second.date.localeCompare(first.date))
      .slice(0, 8);
  }

  private percentOf(rows: AttendanceGroup[]): number | null {
    let presentOrLate = 0;
    let marked = 0;

    for (const row of rows) {
      marked += row._count._all;

      if (row.status === 'PRESENT' || row.status === 'LATE') {
        presentOrLate += row._count._all;
      }
    }

    return marked > 0 ? Math.round((presentOrLate / marked) * 100) : null;
  }

  private toChartPoints(
    rows: AttendanceGroup[],
    buckets: Bucket[],
  ): DashboardChartPointDto[] {
    const points: DashboardChartPointDto[] = buckets.map((bucket) => ({
      label: bucket.label,
      present: 0,
      absent: 0,
      late: 0,
    }));

    for (const row of rows) {
      const time = row.date.getTime();
      const index = buckets.findIndex(
        (bucket) => time >= bucket.start.getTime() && time <= bucket.end.getTime(),
      );

      if (index === -1) continue;

      if (row.status === 'PRESENT') {
        points[index].present += row._count._all;
      } else if (row.status === 'ABSENT') {
        points[index].absent += row._count._all;
      } else if (row.status === 'LATE') {
        points[index].late += row._count._all;
      }
    }

    return points;
  }

  private buildBuckets(range: DashboardRange, today: Date): Bucket[] {
    if (range === 'today') {
      return [{ label: 'Today', start: today, end: today }];
    }

    if (range === 'week') {
      const buckets: Bucket[] = [];

      for (let offset = 6; offset >= 0; offset--) {
        const day = this.addDays(today, -offset);
        buckets.push({ label: this.weekdayShort(day), start: day, end: day });
      }

      return buckets;
    }

    const buckets: Bucket[] = [];

    for (let weekIndex = 4; weekIndex >= 0; weekIndex--) {
      const end = this.addDays(today, -weekIndex * 6);
      const start = this.addDays(end, -5);
      buckets.push({ label: this.shortDate(start), start, end });
    }

    return buckets;
  }

  private pkDateString(date: Date): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: PK_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }

  private pkWeekday(): string {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: PK_TIMEZONE,
      weekday: 'long',
    })
      .format(new Date())
      .toUpperCase();
  }

  private toUtcDate(dateString: string): Date {
    return new Date(`${dateString}T00:00:00.000Z`);
  }

  private addDays(date: Date, days: number): Date {
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  }

  private weekdayShort(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      weekday: 'short',
    }).format(date);
  }

  private shortDate(date: Date): string {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
    }).format(date);
  }
}

import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  RoleType,
  SubscriptionRequestStatus,
  SubscriptionStatus,
} from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import {
  GRACE_PERIOD_DAYS,
  selectPermissionKeysForModules,
} from '../../common/constants/subscription.ts';
import { rolePermissions } from '../../common/constants/role-permissions.ts';
import {
  addDays,
  calculateEndDate,
  resolveEffectiveStatus,
  toSubscriptionSummary,
} from './subscription.util.ts';
import { CreateSubscriptionRequestDto } from './dto/create-subscription-request.dto.ts';
import { AssignSubscriptionDto } from './dto/assign-subscription.dto.ts';
import { ReviewSubscriptionRequestDto } from './dto/review-subscription-request.dto.ts';
import { FindSubscriptionRequestsQueryDto } from './dto/find-subscription-requests.dto.ts';
import {
  MyPlanResponseDto,
  SubscriptionHistoryItemDto,
  SubscriptionHistoryResponseDto,
  SubscriptionRequestDataDto,
  SubscriptionRequestResponseDto,
  SubscriptionRequestsResponseDto,
} from './dto/subscription-response.dto.ts';
import {
  NotificationEvent,
  NotificationsService,
} from '../notifications/notifications.service.ts';

const subscriptionInclude = {
  plan: { include: { modules: { include: { module: true } } } },
} as const;

const requestInclude = {
  school: { select: { id: true, name: true } },
  plan: {
    select: {
      id: true,
      name: true,
      trialDays: true,
      billingCycle: true,
      modules: {
        select: { module: { select: { key: true, isActive: true } } },
      },
    },
  },
} as const;

type SubscriptionWithPlan = Prisma.SchoolSubscriptionGetPayload<{
  include: typeof subscriptionInclude;
}>;

type RequestWithRelations = Prisma.SubscriptionRequestGetPayload<{
  include: typeof requestInclude;
}>;

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async myPlan(schoolId: string): Promise<MyPlanResponseDto> {
    const id = this.requireSchoolId(schoolId);
    await this.ensureSchoolExists(id);

    const subscription = await this.findLatestSubscription(id);

    return {
      data: {
        schoolId: id,
        subscription: subscription
          ? toSubscriptionSummary(subscription)
          : null,
      },
      message: 'Subscription retrieved successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  async createRequest(
    userId: string,
    schoolId: string,
    dto: CreateSubscriptionRequestDto,
  ): Promise<SubscriptionRequestResponseDto> {
    const id = this.requireSchoolId(schoolId);
    await this.ensureSchoolExists(id);

    const plan = await this.prisma.plan.findFirst({
      where: { id: dto.planId, isActive: true, isPublic: true },
      select: { id: true },
    });

    if (!plan) {
      throw new BadRequestException('Select an active plan.');
    }

    const pendingRequest = await this.prisma.subscriptionRequest.count({
      where: { schoolId: id, status: SubscriptionRequestStatus.PENDING },
    });

    if (pendingRequest > 0) {
      throw new ConflictException(
        'A subscription request is already pending for this school.',
      );
    }

    try {
      const request = await this.prisma.subscriptionRequest.create({
        data: {
          schoolId: id,
          planId: dto.planId,
          startAs: dto.status ?? SubscriptionStatus.ACTIVE,
          requestedById: userId,
          note: dto.note?.trim() ?? null,
        },
        include: requestInclude,
      });

      const names = await this.getUserNames([
        request.requestedById,
        request.reviewedById,
      ]);

      try {
        const superAdmins = await this.notificationsService.superAdminUserIds();

        await this.notificationsService.notify(
          'subscription.requested',
          superAdmins,
          {
            schoolId: null,
            type: 'subscription.requested',
            title: 'New subscription request',
            message: `${request.school.name} requested the ${request.plan.name} plan.`,
            linkUrl: '/subscription-requests',
          },
        );
      } catch {
        // Ignored intentionally.
      }

      return {
        data: this.toRequestData(request, names),
        message: 'Subscription request submitted successfully.',
        statusCode: HttpStatus.CREATED,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2003') {
          throw new BadRequestException('Select a valid plan for this school.');
        }
      }
      throw new InternalServerErrorException(
        'Failed to submit subscription request.',
      );
    }
  }

  async listRequests(
    query: FindSubscriptionRequestsQueryDto,
    schoolId?: string,
  ): Promise<SubscriptionRequestsResponseDto> {
    const { limit = 10, offset = 0, status, searchKey } = query;

    const where: Prisma.SubscriptionRequestWhereInput = {
      ...(schoolId && { schoolId }),
      ...(status && { status }),
      ...(searchKey && {
        school: { name: { contains: searchKey, mode: 'insensitive' } },
      }),
    };

    try {
      const [requests, total] = await Promise.all([
        this.prisma.subscriptionRequest.findMany({
          where,
          take: limit,
          skip: offset,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          include: requestInclude,
        }),
        this.prisma.subscriptionRequest.count({ where }),
      ]);

      const names = await this.getUserNames(
        requests.flatMap((request) => [
          request.requestedById,
          request.reviewedById,
        ]),
      );

      return {
        data: requests.map((request) => this.toRequestData(request, names)),
        total,
        message: 'Subscription requests retrieved successfully.',
        statusCode: HttpStatus.OK,
      };
    } catch {
      throw new InternalServerErrorException(
        'Failed to retrieve subscription requests.',
      );
    }
  }

  async approveRequest(
    id: string,
    reviewerId: string,
    dto: ReviewSubscriptionRequestDto,
  ): Promise<SubscriptionRequestResponseDto> {
    const request = await this.loadPendingRequest(id);
    const now = new Date();
    const isTrial = request.startAs === SubscriptionStatus.TRIAL;
    const endDate = isTrial
      ? addDays(now, request.plan.trialDays || 14)
      : calculateEndDate(now, request.plan.billingCycle, request.plan);
    const reviewNote = dto.reviewNote?.trim() ?? null;

    await this.prisma.runInTransaction(async (tx) => {
      await tx.schoolSubscription.updateMany({
        where: {
          schoolId: request.schoolId,
          status: { not: SubscriptionStatus.CANCELLED },
        },
        data: { status: SubscriptionStatus.CANCELLED, cancelledAt: now },
      });

      await tx.schoolSubscription.create({
        data: {
          schoolId: request.schoolId,
          planId: request.planId,
          status: isTrial
            ? SubscriptionStatus.TRIAL
            : SubscriptionStatus.ACTIVE,
          startDate: now,
          endDate,
          trialEndsAt: isTrial ? endDate : null,
          graceEndsAt: addDays(endDate, GRACE_PERIOD_DAYS),
          notes: reviewNote,
        },
      });

      await tx.subscriptionRequest.update({
        where: { id },
        data: {
          status: SubscriptionRequestStatus.APPROVED,
          reviewedById: reviewerId,
          reviewedAt: now,
          reviewNote,
        },
      });

      await this.grantSystemRolePermissions(
        tx,
        request.schoolId,
        request.plan.modules
          .filter(({ module }) => module.isActive)
          .map(({ module }) => module.key),
      );
    });

    const response = await this.loadReviewedRequest(
      id,
      'Subscription request approved successfully.',
    );

    await this.notifySchoolAdmins(
      request.schoolId,
      'subscription.approved',
      'Subscription approved',
      `Your ${request.plan.name} plan is now active.`,
    );

    return response;
  }

  async rejectRequest(
    id: string,
    reviewerId: string,
    dto: ReviewSubscriptionRequestDto,
  ): Promise<SubscriptionRequestResponseDto> {
    const request = await this.loadPendingRequest(id);
    const reviewNote = dto.reviewNote?.trim() ?? null;

    await this.prisma.subscriptionRequest.update({
      where: { id },
      data: {
        status: SubscriptionRequestStatus.REJECTED,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewNote,
      },
    });

    const response = await this.loadReviewedRequest(
      id,
      'Subscription request rejected.',
    );

    await this.notifySchoolAdmins(
      request.schoolId,
      'subscription.rejected',
      'Subscription request rejected',
      `Your request for the ${request.plan.name} plan was rejected.${
        reviewNote ? ` Reason: ${reviewNote}.` : ''
      }`,
    );

    return response;
  }

  async assign(
    dto: AssignSubscriptionDto,
  ): Promise<MyPlanResponseDto> {
    const schoolId = dto.schoolId?.trim();

    if (!schoolId) {
      throw new BadRequestException('School is required.');
    }

    await this.ensureSchoolExists(schoolId);

    const plan = await this.prisma.plan.findFirst({
      where: { id: dto.planId, isActive: true },
      include: { modules: { include: { module: true } } },
    });

    if (!plan) {
      throw new BadRequestException('Select an active plan.');
    }

    const startDate = dto.startDate ? new Date(dto.startDate) : new Date();
    let endDate = dto.endDate
      ? new Date(dto.endDate)
      : calculateEndDate(startDate, plan.billingCycle, plan);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new BadRequestException('Invalid subscription dates.');
    }

    if (endDate <= startDate) {
      throw new BadRequestException('End date must be after the start date.');
    }

    const status = dto.status ?? 'ACTIVE';
    let trialEndsAt: Date | null = null;

    if (status === 'TRIAL') {
      trialEndsAt = dto.endDate ? endDate : addDays(startDate, plan.trialDays || 14);
      endDate = trialEndsAt;
    }

    const now = new Date();

    try {
      const subscription = await this.prisma.runInTransaction(async (tx) => {
        await tx.schoolSubscription.updateMany({
          where: {
            schoolId,
            status: { not: SubscriptionStatus.CANCELLED },
          },
          data: { status: SubscriptionStatus.CANCELLED, cancelledAt: now },
        });

        const subscription = await tx.schoolSubscription.create({
          data: {
            schoolId,
            planId: plan.id,
            status:
              status === 'TRIAL'
                ? SubscriptionStatus.TRIAL
                : SubscriptionStatus.ACTIVE,
            startDate,
            endDate,
            trialEndsAt,
            graceEndsAt: addDays(endDate, GRACE_PERIOD_DAYS),
            notes: dto.note?.trim() ?? null,
          },
          include: subscriptionInclude,
        });

        await this.grantSystemRolePermissions(
          tx,
          schoolId,
          plan.modules
            .filter(({ module }) => module.isActive)
            .map(({ module }) => module.key),
        );

        return subscription;
      });

      await this.notifySchoolAdmins(
        schoolId,
        'subscription.assigned',
        'Subscription updated',
        `Your subscription has been updated to the ${plan.name} plan.`,
      );

      return {
        data: {
          schoolId,
          subscription: toSubscriptionSummary(subscription),
        },
        message: 'Subscription assigned successfully.',
        statusCode: HttpStatus.CREATED,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2003') {
          throw new BadRequestException('Select a valid school and plan.');
        }
      }
      throw new InternalServerErrorException(
        'Failed to assign subscription.',
      );
    }
  }

  async schoolHistory(
    schoolId: string,
  ): Promise<SubscriptionHistoryResponseDto> {
    await this.ensureSchoolExists(schoolId);

    const subscriptions = await this.prisma.schoolSubscription.findMany({
      where: { schoolId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { plan: { select: { name: true } } },
    });

    const data: SubscriptionHistoryItemDto[] = subscriptions.map(
      (subscription) => ({
        id: subscription.id,
        planId: subscription.planId,
        planName: subscription.plan.name,
        status: resolveEffectiveStatus(subscription),
        startDate: subscription.startDate,
        endDate: subscription.endDate,
        notes: subscription.notes,
        cancelledAt: subscription.cancelledAt,
        createdAt: subscription.createdAt,
      }),
    );

    return {
      data,
      total: data.length,
      message: 'Subscription history retrieved successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  // When a plan becomes active, system roles receive the default permissions
  // for the modules it includes. Existing grants are never removed.
  private async grantSystemRolePermissions(
    tx: Prisma.TransactionClient,
    schoolId: string,
    planModuleKeys: string[],
  ): Promise<void> {
    const roles = await tx.role.findMany({
      where: { schoolId, type: RoleType.SYSTEM_ROLE },
      select: { id: true, slug: true },
    });

    if (roles.length === 0) return;

    const permissions = await tx.permission.findMany({
      select: { id: true, key: true },
    });
    const permissionIdByKey = new Map(
      permissions.map((permission) => [permission.key, permission.id]),
    );

    for (const role of roles) {
      const keys = selectPermissionKeysForModules(
        rolePermissions[role.slug] ?? [],
        planModuleKeys,
      );
      const permissionIds = keys
        .map((key) => permissionIdByKey.get(key))
        .filter((permissionId): permissionId is string =>
          Boolean(permissionId),
        );

      if (permissionIds.length === 0) continue;

      await tx.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
        skipDuplicates: true,
      });
    }
  }

  // Best-effort: a notification failure must never fail the subscription flow.
  private async notifySchoolAdmins(
    schoolId: string,
    event: NotificationEvent,
    title: string,
    message: string,
  ): Promise<void> {
    try {
      const administrators = await this.notificationsService.usersWithPermission(
        schoolId,
        'subscriptions.view',
      );

      await this.notificationsService.notify(event, administrators, {
        schoolId,
        type: event,
        title,
        message,
        linkUrl: '/my-plan',
      });
    } catch {
      // Ignored intentionally.
    }
  }

  private requireSchoolId(schoolId?: string): string {
    if (!schoolId?.trim()) {
      throw new BadRequestException('School context is required.');
    }
    return schoolId.trim();
  }

  private async ensureSchoolExists(schoolId: string): Promise<void> {
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { id: true },
    });

    if (!school) {
      throw new NotFoundException(`School with ID "${schoolId}" was not found.`);
    }
  }

  private findLatestSubscription(
    schoolId: string,
  ): Promise<SubscriptionWithPlan | null> {
    return this.prisma.schoolSubscription.findFirst({
      where: {
        schoolId,
        status: { not: SubscriptionStatus.CANCELLED },
      },
      orderBy: { createdAt: 'desc' },
      include: subscriptionInclude,
    });
  }

  private async loadPendingRequest(id: string) {
    const request = await this.prisma.subscriptionRequest.findUnique({
      where: { id },
      include: {
        plan: { include: { modules: { include: { module: true } } } },
      },
    });

    if (!request) {
      throw new NotFoundException(
        `Subscription request with ID "${id}" was not found.`,
      );
    }

    if (request.status !== SubscriptionRequestStatus.PENDING) {
      throw new BadRequestException('This request has already been reviewed.');
    }

    if (!request.plan.isActive) {
      throw new BadRequestException('This plan is no longer available.');
    }

    return request;
  }

  private async loadReviewedRequest(
    id: string,
    message: string,
  ): Promise<SubscriptionRequestResponseDto> {
    const request = await this.prisma.subscriptionRequest.findUniqueOrThrow({
      where: { id },
      include: requestInclude,
    });
    const names = await this.getUserNames([
      request.requestedById,
      request.reviewedById,
    ]);

    return {
      data: this.toRequestData(request, names),
      message,
      statusCode: HttpStatus.OK,
    };
  }

  private async getUserNames(
    ids: Array<string | null>,
  ): Promise<Map<string, string>> {
    const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))];

    if (uniqueIds.length === 0) return new Map();

    const users = await this.prisma.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, name: true },
    });

    return new Map(users.map((user) => [user.id, user.name]));
  }

  private toRequestData(
    request: RequestWithRelations,
    names: Map<string, string>,
  ): SubscriptionRequestDataDto {
    return {
      id: request.id,
      schoolId: request.schoolId,
      schoolName: request.school.name,
      planId: request.planId,
      planName: request.plan.name,
      status: request.status,
      startAs: request.startAs,
      requestedById: request.requestedById,
      requestedByName: request.requestedById
        ? (names.get(request.requestedById) ?? null)
        : null,
      reviewedById: request.reviewedById,
      reviewedByName: request.reviewedById
        ? (names.get(request.reviewedById) ?? null)
        : null,
      note: request.note,
      reviewNote: request.reviewNote,
      reviewedAt: request.reviewedAt,
      createdAt: request.createdAt,
    };
  }
}
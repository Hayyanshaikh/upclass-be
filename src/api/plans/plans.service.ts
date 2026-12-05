import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingCycle,
  Prisma,
  SubscriptionRequestStatus,
  SubscriptionStatus,
} from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import { PlanLookupResponseDto } from './dto/plan-lookup-response.dto.ts';
import { CreatePlanDto } from './dto/create-plan.dto.ts';
import { UpdatePlanDto } from './dto/update-plan.dto.ts';
import { FindPlansQueryDto } from './dto/find-plans-query.dto.ts';
import {
  PlanDataDto,
  PlanResponseDto,
  PlansResponseDto,
} from './dto/plan-response.dto.ts';
import { ModuleCatalogResponseDto } from './dto/module-catalog.dto.ts';

const inactiveSubscriptionStatuses = [
  SubscriptionStatus.CANCELLED,
  SubscriptionStatus.EXPIRED,
];

const activeSubscriptionCount = {
  where: { status: { notIn: inactiveSubscriptionStatuses } },
} as const;

const planInclude = {
  modules: { include: { module: true } },
  _count: { select: { subscriptions: activeSubscriptionCount } },
} as const;

type PlanWithModules = Prisma.PlanGetPayload<{ include: typeof planInclude }>;

@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePlanDto): Promise<PlanResponseDto> {
    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException('Plan name is required.');
    }

    const slug = this.slugify(name);

    if (!slug) {
      throw new BadRequestException(
        'Plan name must contain letters or numbers.',
      );
    }

    const moduleIds = await this.resolveModuleIds(dto.moduleKeys);

    try {
      const plan = await this.prisma.plan.create({
        data: {
          name,
          slug,
          description: dto.description?.trim() ?? null,
          price: dto.price ?? 0,
           billingCycle: dto.billingCycle ?? BillingCycle.MONTHLY,
           trialDays: dto.trialDays ?? 0,
           customDays: dto.customDays ?? 0,
           customStartDate: dto.customStartDate ?? null,
           customEndDate: dto.customEndDate ?? null,
          isActive: dto.isActive ?? true,
          isPublic: dto.isPublic ?? true,
          sortOrder: dto.sortOrder ?? 0,
          modules: {
            create: moduleIds.map((moduleId) => ({ moduleId })),
          },
        },
        include: planInclude,
      });

      return {
        data: this.toPlanData(plan),
        message: 'Plan created successfully.',
        statusCode: HttpStatus.CREATED,
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async findAll(query: FindPlansQueryDto): Promise<PlansResponseDto> {
    const { limit = 10, offset = 0, searchKey, status } = query;

    const where: Prisma.PlanWhereInput = {
      ...(searchKey && {
        name: { contains: searchKey, mode: 'insensitive' },
      }),
      ...(status && { isActive: status === 'active' }),
    };

    try {
      const [plans, total] = await Promise.all([
        this.prisma.plan.findMany({
          where,
          take: limit,
          skip: offset,
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          include: planInclude,
        }),
        this.prisma.plan.count({ where }),
      ]);

      return {
        data: plans.map((plan) => this.toPlanData(plan)),
        total,
        message: 'Plans retrieved successfully.',
        statusCode: HttpStatus.OK,
      };
    } catch {
      throw new InternalServerErrorException('Failed to retrieve plans.');
    }
  }

  async findOne(id: string): Promise<PlanResponseDto> {
    const plan = await this.prisma.plan.findUnique({
      where: { id },
      include: planInclude,
    });

    if (!plan) {
      throw new NotFoundException(`Plan with ID "${id}" was not found.`);
    }

    return {
      data: this.toPlanData(plan),
      message: 'Plan retrieved successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  async lookup(schoolScoped = false): Promise<PlanLookupResponseDto> {
    const plans = await this.prisma.plan.findMany({
      where: { isActive: true, ...(schoolScoped && { isPublic: true }) },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
         billingCycle: true,
         price: true,
         trialDays: true,
         customDays: true,
         customStartDate: true,
         customEndDate: true,
        modules: {
          select: { module: { select: { key: true, isActive: true } } },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return {
      data: plans.map((plan) => ({
        id: plan.id,
        name: plan.name,
        code: plan.slug,
        status: 'active',
         billingCycle: plan.billingCycle,
         price: Number(plan.price),
         trialDays: plan.trialDays,
         customDays: plan.customDays,
         customStartDate: plan.customStartDate,
         customEndDate: plan.customEndDate,
        description: plan.description,
        moduleKeys: plan.modules
          .filter(({ module }) => module.isActive)
          .map(({ module }) => module.key)
          .sort(),
      })),
      total: plans.length,
      message: 'Plans retrieved successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  async moduleCatalog(): Promise<ModuleCatalogResponseDto> {
    const modules = await this.prisma.systemModule.findMany({
      where: { isActive: true, isCore: false, NOT: { group: 'Platform' } },
      select: { key: true, name: true, group: true, isCore: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return {
      data: modules,
      total: modules.length,
      message: 'Modules retrieved successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  async update(id: string, dto: UpdatePlanDto): Promise<PlanResponseDto> {
    const existing = await this.prisma.plan.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`Plan with ID "${id}" was not found.`);
    }

    const data: Prisma.PlanUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Plan name cannot be empty.');
      }
      data.name = name;
    }

    if (dto.description !== undefined) {
      data.description = dto.description?.trim() ?? null;
    }
    if (dto.price !== undefined) data.price = dto.price;
    if (dto.billingCycle !== undefined) data.billingCycle = dto.billingCycle;
    if (dto.trialDays !== undefined) data.trialDays = dto.trialDays;
    if (dto.customDays !== undefined) data.customDays = dto.customDays;
    if (dto.customStartDate !== undefined) data.customStartDate = dto.customStartDate;
    if (dto.customEndDate !== undefined) data.customEndDate = dto.customEndDate;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.isPublic !== undefined) data.isPublic = dto.isPublic;
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;

    if (dto.moduleKeys !== undefined) {
      const moduleIds = await this.resolveModuleIds(dto.moduleKeys);
      data.modules = {
        deleteMany: {},
        ...(moduleIds.length > 0 && {
          create: moduleIds.map((moduleId) => ({ moduleId })),
        }),
      };
    }

    try {
      const plan = await this.prisma.plan.update({
        where: { id },
        data,
        include: planInclude,
      });

      return {
        data: this.toPlanData(plan),
        message: 'Plan updated successfully.',
        statusCode: HttpStatus.OK,
      };
    } catch (error) {
      this.handlePrismaError(error, id);
    }
  }

  async remove(id: string): Promise<PlanResponseDto> {
    const plan = await this.prisma.plan.findUnique({
      where: { id },
      include: {
        ...planInclude,
        _count: {
          select: {
            subscriptions: activeSubscriptionCount,
            requests: { where: { status: SubscriptionRequestStatus.PENDING } },
          },
        },
      },
    });

    if (!plan) {
      throw new NotFoundException(`Plan with ID "${id}" was not found.`);
    }

    if (plan._count.subscriptions > 0 || plan._count.requests > 0) {
      throw new ConflictException(
        'Plan is in use by active schools or pending requests. Deactivate it instead.',
      );
    }

    const data = this.toPlanData(plan);

    await this.prisma.$transaction([
      this.prisma.subscriptionRequest.deleteMany({ where: { planId: id } }),
      this.prisma.schoolSubscription.deleteMany({ where: { planId: id } }),
      this.prisma.plan.delete({ where: { id } }),
    ]);

    return {
      data,
      message: 'Plan deleted successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  private async resolveModuleIds(keys?: string[]): Promise<string[]> {
    if (keys === undefined) return [];

    const uniqueKeys = [...new Set(keys)];
    const modules = await this.prisma.systemModule.findMany({
      where: { key: { in: uniqueKeys } },
    });

    const foundKeys = new Set(modules.map((module) => module.key));
    const missingKeys = uniqueKeys.filter((key) => !foundKeys.has(key));

    if (missingKeys.length > 0) {
      throw new BadRequestException(
        `Unknown modules: ${missingKeys.join(', ')}.`,
      );
    }

    const invalidKeys = modules
      .filter((module) => module.isCore || module.group === 'Platform')
      .map((module) => module.key);

    if (invalidKeys.length > 0) {
      throw new BadRequestException(
        `These modules cannot be added to a plan: ${invalidKeys.join(', ')}.`,
      );
    }

    return modules.map((module) => module.id);
  }

  private toPlanData(plan: PlanWithModules): PlanDataDto {
    const modules = plan.modules
      .map(({ module }) => ({
        key: module.key,
        name: module.name,
        group: module.group,
      }))
      .sort((a, b) => a.key.localeCompare(b.key));

    return {
      id: plan.id,
      name: plan.name,
      slug: plan.slug,
      description: plan.description,
      price: Number(plan.price),
       billingCycle: plan.billingCycle,
       trialDays: plan.trialDays,
       customStartDate: plan.customStartDate,
       customEndDate: plan.customEndDate,
      isActive: plan.isActive,
      isPublic: plan.isPublic,
      sortOrder: plan.sortOrder,
      moduleKeys: modules.map((module) => module.key),
      modules,
      schoolsCount: plan._count.subscriptions,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    };
  }

  private slugify(value: string): string {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  private handlePrismaError(error: unknown, id?: string): never {
    if (
      error instanceof BadRequestException ||
      error instanceof ConflictException ||
      error instanceof NotFoundException
    ) {
      throw error;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('A plan with this name already exists.');
      }
      if (error.code === 'P2025') {
        throw new NotFoundException(`Plan with ID "${id}" was not found.`);
      }
    }

    throw new InternalServerErrorException('Plan operation failed.');
  }
}
import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';
import type { NotificationEvent } from '../notifications/notifications.service.ts';
import { FEE_STRUCTURE_PERMISSIONS } from './entities/fees.permission.ts';
import {
  CreateFeeStructureDto,
  FeeHeadInputDto,
  FindFeeStructuresQueryDto,
  UpdateFeeStructureDto,
} from './dto/fee-structure.dto.ts';
import type {
  FeeHeadBillingTypeValue,
  FeeStructureStatusValue,
} from './dto/fee-structure.dto.ts';
import {
  FeeStructureDto,
  FeeStructureLookupItemDto,
  FeeStructureLookupResponseDto,
  FeeStructuresListResponseDto,
} from './dto/fee-structure-response.dto.ts';
import type { FeeStructureSingleResponseDto } from './dto/fee-structure-response.dto.ts';

const DEFAULT_LIMIT = 100;

const BILLING_TYPE_TO_DB = {
  Monthly: 'MONTHLY',
  Yearly: 'YEARLY',
  'One-time': 'ONE_TIME',
} as const;

const BILLING_TYPE_FROM_DB: Record<string, FeeHeadBillingTypeValue> = {
  MONTHLY: 'Monthly',
  YEARLY: 'Yearly',
  ONE_TIME: 'One-time',
};

const STATUS_TO_DB = {
  Active: 'ACTIVE',
  Inactive: 'INACTIVE',
} as const;

const STATUS_FROM_DB: Record<string, FeeStructureStatusValue> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

type FeeStructureWithRelations = Prisma.FeeStructureGetPayload<{
  include: {
    class: { include: { academicYear: true } };
    feeHeads: true;
  };
}>;

const round2 = (value: number) => Math.round(value * 100) / 100;

@Injectable()
export class FeeStructuresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private readonly structureInclude = {
    class: { include: { academicYear: true } },
    feeHeads: { orderBy: { sortOrder: 'asc' } },
  } satisfies Prisma.FeeStructureInclude;

  async findAll(
    query: FindFeeStructuresQueryDto,
    schoolId: string,
  ): Promise<FeeStructuresListResponseDto> {
    this.ensureSchoolContext(schoolId);

    const { limit = DEFAULT_LIMIT, offset = 0 } = query;
    const search = query.search?.trim();

    const where: Prisma.FeeStructureWhereInput = {
      schoolId,
      ...(query.status && { status: STATUS_TO_DB[query.status] }),
      ...((search || query.academicYear) && {
        class: {
          ...(search && {
            name: { contains: search, mode: 'insensitive' },
          }),
          ...(query.academicYear && {
            academicYear: { year: query.academicYear },
          }),
        },
      }),
    };

    try {
      const [records, total] = await Promise.all([
        this.prisma.feeStructure.findMany({
          where,
          include: this.structureInclude,
          orderBy: [{ class: { name: 'asc' } }, { id: 'asc' }],
          take: limit,
          skip: offset,
        }),
        this.prisma.feeStructure.count({ where }),
      ]);

      return {
        data: records.map((record) => this.toDto(record)),
        total,
        message: 'Fee structures retrieved successfully.',
        statusCode: HttpStatus.OK,
      };
    } catch {
      throw new InternalServerErrorException(
        'Failed to retrieve fee structures.',
      );
    }
  }

  async lookup(schoolId: string): Promise<FeeStructureLookupResponseDto> {
    this.ensureSchoolContext(schoolId);

    const records = await this.prisma.feeStructure.findMany({
      where: { schoolId },
      include: this.structureInclude,
      orderBy: [{ class: { name: 'asc' } }, { id: 'asc' }],
    });

    return {
      data: records.map((record) => ({
        classId: record.classId,
        className: record.class.name,
        academicYear: record.class.academicYear.year,
        structureId: record.id,
        monthlyTotal: this.totals(record).monthly,
      })),
      message: 'Fee structure lookup retrieved successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  async findOne(
    id: string,
    schoolId: string,
  ): Promise<FeeStructureSingleResponseDto> {
    const record = await this.findScoped(id, schoolId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Fee structure retrieved successfully.',
      data: this.toDto(record),
    };
  }

  async create(
    dto: CreateFeeStructureDto,
    schoolId: string,
    actorId?: string,
  ): Promise<FeeStructureSingleResponseDto> {
    this.ensureSchoolContext(schoolId);
    const classroom = await this.findClass(dto.classId, schoolId);

    try {
      const record = await this.prisma.feeStructure.create({
        data: {
          schoolId,
          classId: classroom.id,
          dueDay: dto.dueDay ?? 1,
          lateFine: dto.lateFine ?? 0,
          siblingDiscount: dto.siblingDiscount ?? 0,
          gracePeriod: dto.gracePeriod ?? 0,
          status: STATUS_TO_DB[dto.status ?? 'Active'],
          feeHeads: {
            create: dto.feeHeads.map((head, index) =>
              this.headData(head, index),
            ),
          },
        },
        include: this.structureInclude,
      });

      await this.notifyStructureChange(
        'fee.structure_created',
        record,
        schoolId,
        actorId,
      );

      return {
        statusCode: HttpStatus.CREATED,
        message: 'Fee structure created successfully.',
        data: this.toDto(record),
      };
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'A fee structure already exists for this class.',
        );
      }
      throw new InternalServerErrorException(
        'Failed to create fee structure.',
      );
    }
  }

  async update(
    id: string,
    dto: UpdateFeeStructureDto,
    schoolId: string,
    actorId?: string,
  ): Promise<FeeStructureSingleResponseDto> {
    const existing = await this.findScoped(id, schoolId);

    const classId = dto.classId
      ? (await this.findClass(dto.classId, schoolId)).id
      : existing.classId;

    try {
      const record = await this.prisma.feeStructure.update({
        where: { id: existing.id },
        data: {
          classId,
          ...(dto.dueDay !== undefined && { dueDay: dto.dueDay }),
          ...(dto.lateFine !== undefined && {
            lateFine: round2(dto.lateFine),
          }),
          ...(dto.siblingDiscount !== undefined && {
            siblingDiscount: dto.siblingDiscount,
          }),
          ...(dto.gracePeriod !== undefined && {
            gracePeriod: dto.gracePeriod,
          }),
          ...(dto.status && { status: STATUS_TO_DB[dto.status] }),
          ...(dto.feeHeads && {
            feeHeads: {
              deleteMany: {},
              create: dto.feeHeads.map((head, index) =>
                this.headData(head, index),
              ),
            },
          }),
        },
        include: this.structureInclude,
      });

      await this.notifyStructureChange(
        'fee.structure_updated',
        record,
        schoolId,
        actorId,
      );

      return {
        statusCode: HttpStatus.OK,
        message: 'Fee structure updated successfully.',
        data: this.toDto(record),
      };
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'A fee structure already exists for this class.',
        );
      }
      throw new InternalServerErrorException(
        'Failed to update fee structure.',
      );
    }
  }

  async remove(id: string, schoolId: string): Promise<void> {
    const existing = await this.findScoped(id, schoolId);

    try {
      await this.prisma.feeStructure.delete({ where: { id: existing.id } });
    } catch {
      throw new ConflictException('Failed to delete fee structure.');
    }
  }

  private async findScoped(
    id: string,
    schoolId: string,
  ): Promise<FeeStructureWithRelations> {
    this.ensureSchoolContext(schoolId);
    const record = await this.prisma.feeStructure.findFirst({
      where: { id, schoolId },
      include: this.structureInclude,
    });
    if (!record) {
      throw new NotFoundException('Fee structure not found.');
    }
    return record;
  }

  private async findClass(classId: string, schoolId: string) {
    const classroom = await this.prisma.class.findFirst({
      where: { id: classId, schoolId },
      select: { id: true },
    });
    if (!classroom) {
      throw new BadRequestException(
        'Select a valid class for this school.',
      );
    }
    return classroom;
  }

  private ensureSchoolContext(schoolId?: string) {
    if (!schoolId?.trim()) {
      throw new BadRequestException('School context is required.');
    }
  }

  private isUniqueConstraintError(error: unknown) {
    return (
      error instanceof Error &&
      'code' in error &&
      (error as { code?: string }).code === 'P2002'
    );
  }

  private async notifyStructureChange(
    event: NotificationEvent,
    record: FeeStructureWithRelations,
    schoolId: string,
    actorId?: string,
  ): Promise<void> {
    const recipients = (
      await this.notificationsService.usersWithPermission(
        schoolId,
        FEE_STRUCTURE_PERMISSIONS.VIEW,
      )
    ).filter((userId) => userId !== actorId);
    if (!recipients.length) return;

    const action =
      event === 'fee.structure_created' ? 'created' : 'updated';
    const monthly = this.totals(record).monthly.toLocaleString('en-PK');

    await this.notificationsService.notify(event, recipients, {
      schoolId,
      type: event,
      title: `Fee structure ${action}`,
      message: `Fee structure for ${record.class.name} (${record.class.academicYear.year}) ${action} — monthly total Rs. ${monthly}.`,
      linkUrl: '/fee-structure',
    });
  }

  private headData(head: FeeHeadInputDto, index: number) {
    const billingType = head.billingType ?? 'Monthly';
    return {
      name: head.name.trim(),
      amount: round2(head.amount),
      billingType: BILLING_TYPE_TO_DB[billingType],
      applyMonth: billingType === 'Yearly' ? (head.applyMonth ?? null) : null,
      sortOrder: index,
    };
  }

  private totals(record: FeeStructureWithRelations) {
    let monthly = 0;
    let yearly = 0;
    let oneTime = 0;
    for (const head of record.feeHeads) {
      const amount = Number(head.amount);
      if (head.billingType === 'YEARLY') yearly += amount;
      else if (head.billingType === 'ONE_TIME') oneTime += amount;
      else monthly += amount;
    }
    return {
      monthly: round2(monthly),
      yearly: round2(yearly),
      oneTime: round2(oneTime),
    };
  }

  private toDto(record: FeeStructureWithRelations): FeeStructureDto {
    const totals = this.totals(record);
    return {
      id: record.id,
      classId: record.classId,
      className: record.class.name,
      academicYear: record.class.academicYear.year,
      dueDay: record.dueDay,
      lateFine: Number(record.lateFine),
      siblingDiscount: record.siblingDiscount,
      gracePeriod: record.gracePeriod,
      status: STATUS_FROM_DB[record.status] ?? 'Active',
      feeHeads: record.feeHeads.map((head) => ({
        name: head.name,
        amount: Number(head.amount),
        billingType: BILLING_TYPE_FROM_DB[head.billingType] ?? 'Monthly',
        applyMonth: head.applyMonth,
      })),
      monthlyTotal: totals.monthly,
      yearlyTotal: totals.yearly,
      oneTimeTotal: totals.oneTime,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}

import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  WorkEntryStatus,
  WorkEntryType,
} from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import {
  CreateWorkEntryDto,
  CreateWorkEntrySubjectDto,
  FindWorkEntriesQueryDto,
  UpdateWorkEntryDto,
} from './dto/work-management.dto.ts';
import {
  WorkEntriesResponseDto,
  WorkEntryDeleteResponseDto,
  WorkEntryDto,
  WorkEntryFindOneResponseDto,
  WorkEntrySubjectDto,
  WorkSubjectOptionsResponseDto,
} from './dto/work-management-response.dto.ts';

const subjectSelect = {
  id: true,
  name: true,
  code: true,
  type: true,
  status: true,
  hasPractical: true,
  defaultTotalMarks: true,
  defaultPassingMarks: true,
} satisfies Prisma.SubjectSelect;

const workEntryInclude = {
  class: { select: { id: true, name: true } },
  classSection: {
    select: { id: true, section: { select: { name: true } } },
  },
  subjects: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      subjectId: true,
      title: true,
      chapter: true,
      description: true,
      bookPage: true,
      exercise: true,
      createdAt: true,
      subject: { select: { id: true, name: true, code: true } },
      attachments: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true, url: true },
      },
    },
  },
  teacher: {
    select: { id: true, firstName: true, lastName: true, employeeId: true },
  },
  createdByUser: { select: { id: true, name: true } },
} satisfies Prisma.WorkEntryInclude;

type WorkEntryWithRelations = Prisma.WorkEntryGetPayload<{
  include: typeof workEntryInclude;
}>;

type SubjectRowData = {
  subjectId: string | null;
  title: string;
  chapter: string | null;
  description: string;
  bookPage: string | null;
  exercise: string | null;
  attachments: { name: string; url: string }[];
};

type WorkActor = {
  userId: string;
  isAdmin: boolean;
  teacherId: string | null;
};

const TYPE_LABELS: Record<WorkEntryType, string> = {
  [WorkEntryType.CLASS_WORK]: 'Class work',
  [WorkEntryType.HOMEWORK]: 'Homework',
  [WorkEntryType.DAILY_DIARY]: 'Daily diary',
};

const WEEKDAY_NAMES = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

@Injectable()
export class WorkManagementService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    query: FindWorkEntriesQueryDto,
    userId: string,
    roleId: string | undefined,
    schoolId: string,
  ): Promise<WorkEntriesResponseDto> {
    this.ensureSchoolContext(schoolId);

    const {
      limit = 10,
      offset = 0,
      type,
      status,
      classId,
      classSectionId,
      subjectId,
      teacherId,
      dateFrom,
      dateTo,
      searchKey,
    } = query;

    try {
      const actor = await this.resolveActor(userId, roleId, schoolId);
      const access = this.buildAccessWhere(actor, schoolId);
      const conditions: Prisma.WorkEntryWhereInput[] = [access];

      if (type) conditions.push({ type });
      if (status) conditions.push({ status });
      if (classId) conditions.push({ classId });
      if (classSectionId) conditions.push({ classSectionId });
      if (subjectId) {
        conditions.push({ subjects: { some: { subjectId } } });
      }
      if (teacherId) conditions.push({ teacherId });

      if (dateFrom || dateTo) {
        const range: Prisma.DateTimeFilter = {};
        if (dateFrom) range.gte = this.toDateOnly(dateFrom, 'From date');
        if (dateTo) range.lte = this.toDateOnly(dateTo, 'To date');
        conditions.push({ date: range });
      }

      const term = searchKey?.trim();
      if (term) {
        conditions.push({
          OR: [
            {
              subjects: {
                some: {
                  OR: [
                    { title: { contains: term, mode: 'insensitive' } },
                    { chapter: { contains: term, mode: 'insensitive' } },
                    { description: { contains: term, mode: 'insensitive' } },
                    {
                      subject: {
                        is: { name: { contains: term, mode: 'insensitive' } },
                      },
                    },
                  ],
                },
              },
            },
            {
              teacher: {
                firstName: { contains: term, mode: 'insensitive' },
              },
            },
            {
              teacher: {
                lastName: { contains: term, mode: 'insensitive' },
              },
            },
            { class: { name: { contains: term, mode: 'insensitive' } } },
          ],
        });
      }

      const where: Prisma.WorkEntryWhereInput = { AND: conditions };

      const [entries, total] = await Promise.all([
        this.prisma.workEntry.findMany({
          where,
          include: workEntryInclude,
          take: limit,
          skip: offset,
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        }),
        this.prisma.workEntry.count({ where }),
      ]);

      return {
        statusCode: HttpStatus.OK,
        message: 'Work entries retrieved successfully.',
        data: entries.map((entry) =>
          this.toWorkEntryDto(entry, this.canManageEntry(actor, entry)),
        ),
        total,
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async findOne(
    id: string,
    userId: string,
    roleId: string | undefined,
    schoolId: string,
  ): Promise<WorkEntryFindOneResponseDto> {
    this.ensureSchoolContext(schoolId);

    try {
      const actor = await this.resolveActor(userId, roleId, schoolId);
      const access = this.buildAccessWhere(actor, schoolId);
      const entry = await this.prisma.workEntry.findFirst({
        where: { AND: [{ id }, access] },
        include: workEntryInclude,
      });

      if (!entry) {
        throw new NotFoundException(
          `Work entry with ID "${id}" was not found.`,
        );
      }

      return {
        statusCode: HttpStatus.OK,
        message: 'Work entry retrieved successfully.',
        data: this.toWorkEntryDto(entry, this.canManageEntry(actor, entry)),
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async subjectOptions(
    schoolId: string,
  ): Promise<WorkSubjectOptionsResponseDto> {
    this.ensureSchoolContext(schoolId);

    try {
      const subjects = await this.prisma.subject.findMany({
        where: { schoolId },
        orderBy: { name: 'asc' },
        select: subjectSelect,
      });

      return {
        statusCode: HttpStatus.OK,
        message: 'Subject options retrieved successfully.',
        data: subjects,
        total: subjects.length,
      };
    } catch {
      throw new InternalServerErrorException(
        'Failed to retrieve subject options.',
      );
    }
  }

  async create(
    dto: CreateWorkEntryDto,
    userId: string,
    roleId: string | undefined,
    schoolId: string,
  ): Promise<WorkEntryFindOneResponseDto> {
    this.ensureSchoolContext(schoolId);

    try {
      const actor = await this.resolveActor(userId, roleId, schoolId);
      const type = dto.type;
      const status = dto.status ?? WorkEntryStatus.DRAFT;

      const date = this.toDateOnly(dto.date, 'Date');
      await this.ensureWorkingDay(date, schoolId);
      const dueDate = this.resolveDueDate(dto.dueDate, null, date);

      const classId = dto.classId?.trim();
      const classRecord = await this.prisma.class.findFirst({
        where: { id: classId, schoolId },
        select: { id: true },
      });
      if (!classRecord) {
        throw new NotFoundException('Selected class was not found.');
      }

      const classSection = await this.prisma.classSection.findFirst({
        where: {
          id: dto.classSectionId?.trim(),
          classId: classRecord.id,
          class: { schoolId },
        },
        select: { id: true },
      });
      if (!classSection) {
        throw new BadRequestException(
          'Selected section does not belong to the selected class.',
        );
      }

      const subjectRows = await this.resolveSubjectRows(
        type,
        dto.subjects,
        status,
        schoolId,
      );
      const teacherId = await this.resolveTeacherId(
        actor,
        dto.teacherId,
        null,
        schoolId,
      );

      const entry = await this.prisma.workEntry.create({
        data: {
          schoolId,
          type,
          status,
          publishedAt: status === WorkEntryStatus.PUBLISHED ? new Date() : null,
          classId: classRecord.id,
          classSectionId: classSection.id,
          teacherId,
          date,
          dueDate,
          createdByUserId: userId,
          subjects: {
            create: subjectRows.map((row) => this.toSubjectCreateData(row)),
          },
        },
        include: workEntryInclude,
      });

      return {
        statusCode: HttpStatus.CREATED,
        message: `${TYPE_LABELS[type]} ${this.statusVerb(status)} successfully.`,
        data: this.toWorkEntryDto(entry, true),
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async update(
    id: string,
    dto: UpdateWorkEntryDto,
    userId: string,
    roleId: string | undefined,
    schoolId: string,
  ): Promise<WorkEntryFindOneResponseDto> {
    this.ensureSchoolContext(schoolId);

    try {
      const actor = await this.resolveActor(userId, roleId, schoolId);
      const existing = await this.prisma.workEntry.findFirst({
        where: { id, schoolId },
        include: workEntryInclude,
      });

      if (!existing) {
        throw new NotFoundException(
          `Work entry with ID "${id}" was not found.`,
        );
      }

      if (!this.canManageEntry(actor, existing)) {
        throw new ForbiddenException(
          'You can only change work entries you created.',
        );
      }

      const type = dto.type ?? existing.type;
      const status = dto.status ?? existing.status;

      const date = dto.date
        ? this.toDateOnly(dto.date, 'Date')
        : existing.date;
      if (dto.date) {
        await this.ensureWorkingDay(date, schoolId);
      }
      const dueDate = this.resolveDueDate(
        dto.dueDate,
        existing.dueDate,
        date,
      );

      const classId = dto.classId?.trim() || existing.classId;
      const classSectionId =
        dto.classSectionId?.trim() || existing.classSectionId;

      const classRecord = await this.prisma.class.findFirst({
        where: { id: classId, schoolId },
        select: { id: true },
      });
      if (!classRecord) {
        throw new NotFoundException('Selected class was not found.');
      }

      const classSection = await this.prisma.classSection.findFirst({
        where: { id: classSectionId, classId: classRecord.id },
        select: { id: true },
      });
      if (!classSection) {
        throw new BadRequestException(
          'Selected section does not belong to the selected class.',
        );
      }

      let subjectRows: SubjectRowData[] | null = null;
      if (dto.subjects !== undefined) {
        subjectRows = await this.resolveSubjectRows(
          type,
          dto.subjects,
          status,
          schoolId,
        );
      } else {
        if (type !== WorkEntryType.DAILY_DIARY) {
          if (!existing.subjects.length) {
            throw new BadRequestException('Select at least one subject.');
          }
          if (existing.subjects.some((item) => !item.subjectId)) {
            throw new BadRequestException('Select a subject for each row.');
          }
        }
        this.ensureSubjectsComplete(existing.subjects, status);
      }

      const teacherId = await this.resolveTeacherId(
        actor,
        dto.teacherId === undefined ? existing.teacherId : dto.teacherId,
        existing.teacherId,
        schoolId,
      );

      const publishedAt =
        status === WorkEntryStatus.PUBLISHED
          ? (existing.publishedAt ?? new Date())
          : null;

      const entry = await this.prisma.workEntry.update({
        where: { id },
        data: {
          type,
          status,
          publishedAt,
          classId: classRecord.id,
          classSectionId: classSection.id,
          teacherId,
          date,
          dueDate,
          ...(subjectRows !== null
            ? {
                subjects: {
                  deleteMany: {},
                  create: subjectRows.map((row) =>
                    this.toSubjectCreateData(row),
                  ),
                },
              }
            : {}),
        },
        include: workEntryInclude,
      });

      return {
        statusCode: HttpStatus.OK,
        message: `${TYPE_LABELS[type]} updated successfully.`,
        data: this.toWorkEntryDto(entry, true),
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async remove(
    id: string,
    userId: string,
    roleId: string | undefined,
    schoolId: string,
  ): Promise<WorkEntryDeleteResponseDto> {
    this.ensureSchoolContext(schoolId);

    try {
      const actor = await this.resolveActor(userId, roleId, schoolId);
      const existing = await this.prisma.workEntry.findFirst({
        where: { id, schoolId },
        select: {
          id: true,
          type: true,
          createdByUserId: true,
          teacherId: true,
        },
      });

      if (!existing) {
        throw new NotFoundException(
          `Work entry with ID "${id}" was not found.`,
        );
      }

      if (!this.canManageEntry(actor, existing)) {
        throw new ForbiddenException(
          'You can only delete work entries you created.',
        );
      }

      await this.prisma.workEntry.delete({ where: { id } });

      return {
        statusCode: HttpStatus.OK,
        message: `${TYPE_LABELS[existing.type]} deleted successfully.`,
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  private statusVerb(status: WorkEntryStatus): string {
    return status === WorkEntryStatus.PUBLISHED ? 'published' : 'draft saved';
  }

  private cleanOptionalText(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private async resolveActor(
    userId: string,
    roleId: string | undefined,
    schoolId: string,
  ): Promise<WorkActor> {
    const role = roleId
      ? await this.prisma.role.findUnique({
          where: { id: roleId },
          select: { slug: true },
        })
      : null;
    const isAdmin =
      role?.slug === 'school_admin' || role?.slug === 'super_admin';

    if (isAdmin) {
      return { userId, isAdmin: true, teacherId: null };
    }

    const teacher = await this.prisma.teacher.findFirst({
      where: {
        userId,
        OR: [{ schoolId }, { schoolId: null }],
      },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });

    if (!teacher) {
      throw new NotFoundException(
        'No teacher profile is linked to this account for this school.',
      );
    }

    return {
      userId,
      isAdmin: false,
      teacherId: teacher.id,
    };
  }

  private buildAccessWhere(
    actor: WorkActor,
    schoolId: string,
  ): Prisma.WorkEntryWhereInput {
    if (actor.isAdmin) {
      return { schoolId };
    }

    return {
      schoolId,
      OR: [
        { createdByUserId: actor.userId },
        { teacherId: actor.teacherId },
      ],
    };
  }

  private canManageEntry(
    actor: WorkActor,
    entry: { createdByUserId: string | null; teacherId: string | null },
  ): boolean {
    if (actor.isAdmin) return true;
    if (entry.createdByUserId === actor.userId) return true;
    return Boolean(actor.teacherId && entry.teacherId === actor.teacherId);
  }

  private async ensureWorkingDay(
    date: Date,
    schoolId: string,
  ): Promise<void> {
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { workingDays: true },
    });

    if (!school) {
      throw new BadRequestException('School context is required.');
    }

    const configured = new Set(
      school.workingDays
        .map((day) => day.toUpperCase())
        .filter((day) => WEEKDAY_NAMES.includes(day)),
    );
    if (!configured.size) return;

    const dayName = WEEKDAY_NAMES[date.getUTCDay()];
    if (!configured.has(dayName)) {
      throw new BadRequestException('Selected date is not a working day.');
    }
  }

  private resolveDueDate(
    dueDateInput: string | undefined,
    existingDueDate: Date | null,
    date: Date,
  ): Date | null {
    if (dueDateInput === undefined) return existingDueDate;

    const dueDate = this.toDateOnly(dueDateInput, 'Due date');
    if (dueDate.getTime() < date.getTime()) {
      throw new BadRequestException(
        'Due date must be on or after the work date.',
      );
    }
    return dueDate;
  }

  private async resolveSubjectRows(
    type: WorkEntryType,
    rowsInput: CreateWorkEntrySubjectDto[] | undefined,
    status: WorkEntryStatus,
    schoolId: string,
  ): Promise<SubjectRowData[]> {
    const input = rowsInput ?? [];

    if (!input.length) {
      if (type === WorkEntryType.DAILY_DIARY) {
        const rows = [
          this.buildSubjectRow({ subjectId: null, title: '', description: '' }),
        ];
        this.ensureSubjectsComplete(rows, status);
        return rows;
      }
      throw new BadRequestException('Select at least one subject.');
    }

    const hasGeneral = input.some((row) => !row.subjectId?.trim());
    if (hasGeneral) {
      if (type !== WorkEntryType.DAILY_DIARY) {
        throw new BadRequestException('Select a subject for each row.');
      }
      if (input.length > 1) {
        throw new BadRequestException(
          'Daily diary can be general or subject-wise, not both.',
        );
      }
    }

    const subjectIds = new Set<string>();
    for (const row of input) {
      const subjectId = row.subjectId?.trim();
      if (!subjectId) continue;
      if (subjectIds.has(subjectId)) {
        throw new BadRequestException('Each subject can only be added once.');
      }
      subjectIds.add(subjectId);
    }

    if (!hasGeneral) {
      if (!subjectIds.size && type !== WorkEntryType.DAILY_DIARY) {
        throw new BadRequestException('Select at least one subject.');
      }
      const ids = [...subjectIds];
      if (ids.length) {
        const found = await this.prisma.subject.findMany({
          where: { id: { in: ids }, schoolId },
          select: { id: true },
        });
        if (found.length !== ids.length) {
          throw new NotFoundException('Selected subject was not found.');
        }
      }
    }

    const rows = input.map((row) => this.buildSubjectRow(row));
    this.ensureSubjectsComplete(rows, status);
    return rows;
  }

  private buildSubjectRow(row: CreateWorkEntrySubjectDto): SubjectRowData {
    return {
      subjectId: row.subjectId?.trim() || null,
      title: row.title?.trim() ?? '',
      chapter: this.cleanOptionalText(row.chapter),
      description: row.description?.trim() ?? '',
      bookPage: this.cleanOptionalText(row.bookPage),
      exercise: this.cleanOptionalText(row.exercise),
      attachments: this.sanitizeAttachments(row.attachments),
    };
  }

  private ensureSubjectsComplete(
    rows: { title: string; description: string }[],
    status: WorkEntryStatus,
  ): void {
    if (status !== WorkEntryStatus.PUBLISHED) return;

    const incomplete =
      !rows.length ||
      rows.some((row) => !row.title.trim() || !row.description.trim());
    if (incomplete) {
      throw new BadRequestException(
        'Add a title and description for every subject before publishing.',
      );
    }
  }

  private toSubjectCreateData(row: SubjectRowData) {
    return {
      subjectId: row.subjectId,
      title: row.title,
      chapter: row.chapter,
      description: row.description,
      bookPage: row.bookPage,
      exercise: row.exercise,
      ...(row.attachments.length
        ? { attachments: { create: row.attachments } }
        : {}),
    };
  }

  private async resolveTeacherId(
    actor: WorkActor,
    teacherIdInput: string | null | undefined,
    existingTeacherId: string | null,
    schoolId: string,
  ): Promise<string | null> {
    if (!actor.isAdmin) {
      return actor.teacherId;
    }

    const teacherId = teacherIdInput?.trim() || null;
    if (!teacherId) return null;
    if (teacherId === existingTeacherId) return teacherId;

    const teacher = await this.prisma.teacher.findFirst({
      where: { id: teacherId, schoolId },
      select: { id: true },
    });
    if (!teacher) {
      throw new NotFoundException('Selected teacher was not found.');
    }

    return teacher.id;
  }

  private sanitizeAttachments(
    attachments?: { name: string; url: string }[],
  ): { name: string; url: string }[] {
    return (attachments ?? [])
      .map((attachment) => ({
        name: attachment.name?.trim() ?? '',
        url: attachment.url?.trim() ?? '',
      }))
      .filter((attachment) => attachment.name && attachment.url);
  }

  private mapSubjects(
    rows: WorkEntryWithRelations['subjects'],
  ): WorkEntrySubjectDto[] {
    return [...rows]
      .sort(
        (a, b) =>
          (a.subject?.name ?? '').localeCompare(b.subject?.name ?? '') ||
          a.createdAt.getTime() - b.createdAt.getTime(),
      )
      .map((item) => ({
        id: item.id,
        subjectId: item.subjectId,
        subjectName: item.subject?.name ?? null,
        subjectCode: item.subject?.code ?? null,
        title: item.title,
        chapter: item.chapter,
        description: item.description,
        bookPage: item.bookPage,
        exercise: item.exercise,
        attachments: item.attachments.map(({ id, name, url }) => ({
          id,
          name,
          url,
        })),
      }));
  }

  private toWorkEntryDto(
    entry: WorkEntryWithRelations,
    canManage: boolean,
  ): WorkEntryDto {
    return {
      id: entry.id,
      schoolId: entry.schoolId,
      type: entry.type,
      status: entry.status,
      publishedAt: entry.publishedAt,
      classId: entry.classId,
      classSectionId: entry.classSectionId,
      teacherId: entry.teacherId,
      date: entry.date,
      dueDate: entry.dueDate,
      createdByUserId: entry.createdByUserId,
      canManage,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      class: entry.class ?? undefined,
      classSection: entry.classSection
        ? { id: entry.classSection.id, name: entry.classSection.section.name }
        : undefined,
      subjects: this.mapSubjects(entry.subjects),
      teacher: entry.teacher ?? null,
      createdByUser: entry.createdByUser ?? null,
    };
  }

  private ensureSchoolContext(schoolId: string): void {
    if (!schoolId?.trim()) {
      throw new BadRequestException('School context is required.');
    }
  }

  private toDateOnly(value: string, label = 'Date'): Date {
    const date = new Date(`${value}T00:00:00.000Z`);

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      throw new BadRequestException(`${label} is invalid.`);
    }

    return date;
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof HttpException) throw error;

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2003') {
        throw new BadRequestException(
          'One of the selected records is no longer available.',
        );
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('Work entry was not found.');
      }
    }

    throw new InternalServerErrorException('Work entry operation failed.');
  }
}

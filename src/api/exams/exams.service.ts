import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  ExamType,
  GradingScale,
  Prisma,
  StudentStatus,
} from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import { LookupResponseDto } from '../../common/dto/lookup-response.dto.ts';
import {
  CreateExamDto,
  FindExamMarksQueryDto,
  FindExamResultsQueryDto,
  FindExamsQueryDto,
  PublishExamResultsDto,
  SaveExamMarksDto,
  UpdateExamDto,
} from './dto/exams.dto.ts';
import type {
  ExamStatusValue,
  ExamTypeValue,
  GradingScaleValue,
} from './dto/exams.dto.ts';
import {
  ExamClassSectionOptionDto,
  ExamDateSheetItemDto,
  ExamDto,
  ExamFindOneResponseDto,
  ExamMarksResponseDto,
  ExamResultRowDto,
  ExamResultsResponseDto,
  ExamsListResponseDto,
  ResultCardDataDto,
  ResultCardResponseDto,
  ResultCardStudentDto,
  ResultCardsResponseDto,
  SaveExamMarksResponseDto,
} from './dto/exams-response.dto.ts';

const SCHOOL_TIME_ZONE = 'Asia/Karachi';
const DEFAULT_EXAM_LIMIT = 10;
const DEFAULT_RESULTS_LIMIT = 20;

const EXAM_TYPE_TO_DB: Record<ExamTypeValue, ExamType> = {
  'Mid-term': ExamType.MID_TERM,
  'Monthly test': ExamType.MONTHLY_TEST,
  Quiz: ExamType.QUIZ,
  Practical: ExamType.PRACTICAL,
  'Unit test': ExamType.UNIT_TEST,
};

const EXAM_TYPE_FROM_DB: Record<ExamType, ExamTypeValue> = {
  [ExamType.MID_TERM]: 'Mid-term',
  [ExamType.MONTHLY_TEST]: 'Monthly test',
  [ExamType.QUIZ]: 'Quiz',
  [ExamType.PRACTICAL]: 'Practical',
  [ExamType.UNIT_TEST]: 'Unit test',
};

const GRADING_TO_DB: Record<GradingScaleValue, GradingScale> = {
  letter: GradingScale.LETTER,
  percentage: GradingScale.PERCENTAGE,
  'pass-fail': GradingScale.PASS_FAIL,
};

const GRADING_FROM_DB: Record<GradingScale, GradingScaleValue> = {
  [GradingScale.LETTER]: 'letter',
  [GradingScale.PERCENTAGE]: 'percentage',
  [GradingScale.PASS_FAIL]: 'pass-fail',
};

const examInclude = {
  classes: {
    include: {
      class: {
        include: {
          sections: {
            include: { section: true },
            orderBy: { section: { name: 'asc' } },
          },
        },
      },
    },
    orderBy: { class: { name: 'asc' } },
  },
  subjects: { orderBy: { sortOrder: 'asc' } },
  _count: { select: { marks: true } },
} satisfies Prisma.ExamInclude;

type ExamWithRelations = Prisma.ExamGetPayload<{
  include: typeof examInclude;
}>;

type ExamSubjectRow = ExamWithRelations['subjects'][number];

type CohortStudent = {
  id: string;
  firstName: string;
  lastName: string;
  roll: string;
};

type CohortMark = {
  studentId: string;
  examSubjectId: string;
  marks: number | null;
  absent: boolean;
  remarks?: string | null;
};

type CohortRow = {
  student: CohortStudent;
  total: number;
  maximum: number;
  percentage: number;
  grade: string;
  result: 'Pass' | 'Fail';
  rank: number;
};

function todayDateString(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SCHOOL_TIME_ZONE,
  }).format(new Date());
}

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseDateOnly(value: string, label: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(`${label} is not a valid date.`);
  }
  return date;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function gradeFor(percentage: number): string {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B';
  if (percentage >= 60) return 'C';
  if (percentage >= 50) return 'D';
  if (percentage >= 40) return 'E';
  return 'F';
}

@Injectable()
export class ExamsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    query: FindExamsQueryDto,
    schoolId: string,
  ): Promise<ExamsListResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const { searchKey, type, status, classId } = query;
      const limit = query.limit ?? DEFAULT_EXAM_LIMIT;
      const offset = query.offset ?? 0;

      const where: Prisma.ExamWhereInput = {
        schoolId,
        ...(searchKey?.trim() && {
          name: { contains: searchKey.trim(), mode: 'insensitive' as const },
        }),
        ...(type && { type: EXAM_TYPE_TO_DB[type] }),
        ...(classId?.trim() && {
          classes: { some: { classId: classId.trim() } },
        }),
      };

      const exams = await this.prisma.exam.findMany({
        where,
        include: examInclude,
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
      });

      const statuses = await this.resolveStatuses(exams, schoolId);
      let items = exams.map((exam) =>
        this.toExamDto(exam, statuses.get(exam.id) ?? 'Scheduled'),
      );
      if (status) {
        items = items.filter((item) => item.status === status);
      }

      const total = items.length;
      const data = items.slice(offset, offset + limit);

      return {
        statusCode: HttpStatus.OK,
        message: 'Exams retrieved successfully.',
        data,
        total,
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async lookup(schoolId: string): Promise<LookupResponseDto> {
    const exams = await this.prisma.exam.findMany({
      where: { schoolId },
      select: { id: true, name: true },
      orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
    });
    return {
      data: exams,
      total: exams.length,
      message: 'Exams retrieved successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  async findOne(
    id: string,
    schoolId: string,
  ): Promise<ExamFindOneResponseDto> {
    try {
      const exam = await this.findExamOrThrow(id, schoolId);
      const statuses = await this.resolveStatuses([exam], schoolId);
      return {
        statusCode: HttpStatus.OK,
        message: 'Exam retrieved successfully.',
        data: this.toExamDto(exam, statuses.get(exam.id) ?? 'Scheduled'),
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async create(
    dto: CreateExamDto,
    schoolId: string,
  ): Promise<ExamFindOneResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Exam name is required.');
      }

      const startDate = parseDateOnly(dto.startDate, 'Start date');
      const endDate = parseDateOnly(dto.endDate, 'End date');
      if (endDate.getTime() < startDate.getTime()) {
        throw new BadRequestException(
          'End date must be on or after the start date.',
        );
      }

      const classIds = await this.validateClasses(dto.classIds, schoolId);
      const dateSheet = await this.validateDateSheet(dto.dateSheet, schoolId);

      const exam = await this.prisma.exam.create({
        data: {
          schoolId,
          name,
          type: EXAM_TYPE_TO_DB[dto.type],
          term: dto.term?.trim() || null,
          academicYear: dto.academicYear?.trim() || null,
          startDate,
          endDate,
          passingPercentage: dto.passingPercentage,
          gradingScale: GRADING_TO_DB[dto.gradingScale],
          showRank: dto.showRank,
          notifyParents: dto.notifyParents,
          classes: {
            create: classIds.map((classId) => ({ classId })),
          },
          subjects: {
            create: dateSheet.map((entry, index) => ({
              ...entry,
              sortOrder: index,
            })),
          },
        },
        include: examInclude,
      });

      const statuses = await this.resolveStatuses([exam], schoolId);
      return {
        statusCode: HttpStatus.CREATED,
        message: 'Exam created successfully.',
        data: this.toExamDto(exam, statuses.get(exam.id) ?? 'Scheduled'),
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async update(
    id: string,
    dto: UpdateExamDto,
    schoolId: string,
  ): Promise<ExamFindOneResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const existing = await this.findExamOrThrow(id, schoolId);
      const marksExist = existing._count.marks > 0;

      const scalarData: Prisma.ExamUpdateInput = {};

      if (dto.name !== undefined) {
        const name = dto.name.trim();
        if (!name) {
          throw new BadRequestException('Exam name is required.');
        }
        scalarData.name = name;
      }
      if (dto.type !== undefined) {
        scalarData.type = EXAM_TYPE_TO_DB[dto.type];
      }
      if (dto.term !== undefined) {
        scalarData.term = dto.term?.trim() || null;
      }
      if (dto.academicYear !== undefined) {
        scalarData.academicYear = dto.academicYear?.trim() || null;
      }
      if (dto.passingPercentage !== undefined) {
        scalarData.passingPercentage = dto.passingPercentage;
      }
      if (dto.gradingScale !== undefined) {
        scalarData.gradingScale = GRADING_TO_DB[dto.gradingScale];
      }
      if (dto.showRank !== undefined) {
        scalarData.showRank = dto.showRank;
      }
      if (dto.notifyParents !== undefined) {
        scalarData.notifyParents = dto.notifyParents;
      }

      if (dto.startDate !== undefined || dto.endDate !== undefined) {
        const startDate =
          dto.startDate !== undefined
            ? parseDateOnly(dto.startDate, 'Start date')
            : existing.startDate;
        const endDate =
          dto.endDate !== undefined
            ? parseDateOnly(dto.endDate, 'End date')
            : existing.endDate;
        if (endDate.getTime() < startDate.getTime()) {
          throw new BadRequestException(
            'End date must be on or after the start date.',
          );
        }
        scalarData.startDate = startDate;
        scalarData.endDate = endDate;
      }

      let classIdsToWrite: string[] | undefined;
      if (dto.classIds !== undefined) {
        const classIds = await this.validateClasses(dto.classIds, schoolId);
        if (marksExist) {
          const existingIds = new Set(existing.classes.map((c) => c.classId));
          const unchanged =
            existingIds.size === classIds.length &&
            classIds.every((classId) => existingIds.has(classId));
          if (!unchanged) {
            throw new BadRequestException(
              'Classes cannot be changed once marks are recorded.',
            );
          }
        } else {
          classIdsToWrite = classIds;
        }
      }

      let dateSheetToWrite:
        | Awaited<ReturnType<ExamsService['validateDateSheet']>>
        | undefined;
      if (dto.dateSheet !== undefined) {
        const dateSheet = await this.validateDateSheet(dto.dateSheet, schoolId);
        if (marksExist) {
          const existingSignature = this.dateSheetSignature(existing.subjects);
          const nextSignature = this.dateSheetSignature(
            dateSheet.map((entry) => ({
              subjectId: entry.subjectId,
              date: entry.date,
              startTime: entry.startTime,
              totalMarks: entry.totalMarks,
              passingMarks: entry.passingMarks,
            })),
          );
          if (existingSignature !== nextSignature) {
            throw new BadRequestException(
              'Date sheet cannot be changed once marks are recorded.',
            );
          }
        } else {
          dateSheetToWrite = dateSheet;
        }
      }

      const updated = await this.prisma.runInTransaction(async (tx) => {
        if (classIdsToWrite) {
          await tx.examClass.deleteMany({ where: { examId: id } });
          await tx.examClass.createMany({
            data: classIdsToWrite.map((classId) => ({ examId: id, classId })),
          });
        }
        if (dateSheetToWrite) {
          await tx.examSubject.deleteMany({ where: { examId: id } });
          await tx.examSubject.createMany({
            data: dateSheetToWrite.map((entry, index) => ({
              examId: id,
              ...entry,
              sortOrder: index,
            })),
          });
        }
        return tx.exam.update({
          where: { id },
          data: scalarData,
          include: examInclude,
        });
      });

      const statuses = await this.resolveStatuses([updated], schoolId);
      return {
        statusCode: HttpStatus.OK,
        message: 'Exam updated successfully.',
        data: this.toExamDto(updated, statuses.get(updated.id) ?? 'Scheduled'),
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async remove(id: string, schoolId: string): Promise<void> {
    try {
      this.ensureSchoolContext(schoolId);
      const exam = await this.findExamOrThrow(id, schoolId);
      if (exam._count.marks > 0) {
        throw new ConflictException(
          'Exam has recorded marks and cannot be deleted.',
        );
      }
      await this.prisma.exam.delete({ where: { id } });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException('Exam is linked to other records.');
      }
      this.handlePrismaError(error);
    }
  }

  async findMarks(
    examId: string,
    query: FindExamMarksQueryDto,
    schoolId: string,
  ): Promise<ExamMarksResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const exam = await this.findExamOrThrow(examId, schoolId);
      const subject = this.resolveExamSubject(exam, query.examSubjectId);
      const classSection = await this.resolveExamClassSection(
        exam,
        query.classSectionId,
        schoolId,
      );

      const students = await this.prisma.student.findMany({
        where: {
          schoolId,
          status: StudentStatus.ACTIVE,
          classSectionId: classSection.id,
        },
        orderBy: { roll: 'asc' },
        select: { id: true, firstName: true, lastName: true, roll: true },
      });
      const search = query.searchKey?.trim().toLowerCase();
      const filteredStudents = search
        ? students.filter((student) => {
            const name = `${student.firstName} ${student.lastName}`
              .trim()
              .toLowerCase();
            return (
              name.includes(search) || student.roll.toLowerCase().includes(search)
            );
          })
        : students;
      const studentIds = filteredStudents.map((student) => student.id);

      const marks = studentIds.length
        ? await this.prisma.examMark.findMany({
            where: {
              examId: exam.id,
              examSubjectId: subject.id,
              studentId: { in: studentIds },
            },
            select: {
              studentId: true,
              marks: true,
              absent: true,
              remarks: true,
            },
          })
        : [];
      const markByStudent = new Map(marks.map((mark) => [mark.studentId, mark]));

      return {
        statusCode: HttpStatus.OK,
        message: 'Marks retrieved successfully.',
        data: {
          subject: this.toDateSheetItem(subject),
          classSection: this.toClassSectionOption(classSection),
          students: filteredStudents.map((student) => {
            const mark = markByStudent.get(student.id);
            return {
              studentId: student.id,
              roll: student.roll,
              name: `${student.firstName} ${student.lastName}`.trim(),
              marks: mark?.marks ?? null,
              absent: mark?.absent ?? false,
              remarks: mark?.remarks ?? null,
            };
          }),
          total: filteredStudents.length,
        },
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async saveMarks(
    examId: string,
    dto: SaveExamMarksDto,
    schoolId: string,
    roleId?: string,
  ): Promise<SaveExamMarksResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const exam = await this.findExamOrThrow(examId, schoolId);

      if (exam.isPublished && !(await this.isSuperAdmin(roleId))) {
        throw new BadRequestException(
          'Results are published. Only the super admin can edit marks.',
        );
      }

      const subject = this.resolveExamSubject(exam, dto.examSubjectId);
      const classSection = await this.resolveExamClassSection(
        exam,
        dto.classSectionId,
        schoolId,
      );

      const roster = await this.prisma.student.findMany({
        where: {
          schoolId,
          status: StudentStatus.ACTIVE,
          classSectionId: classSection.id,
        },
        select: { id: true },
      });
      const rosterIds = new Set(roster.map((student) => student.id));
      const seenStudentIds = new Set<string>();

      const records = dto.records.map((record) => {
        const studentId = record.studentId?.trim();
        if (!studentId || !rosterIds.has(studentId)) {
          throw new BadRequestException(
            'Marks include students who are not in the selected class section.',
          );
        }
        if (seenStudentIds.has(studentId)) {
          throw new BadRequestException(
            'Each student can only appear once in marks.',
          );
        }
        seenStudentIds.add(studentId);

        const absent = record.absent === true;
        const remarks = record.remarks?.trim() || null;
        let marks: number | null = null;
        if (!absent && record.marks !== null && record.marks !== undefined) {
          const value = Number(record.marks);
          if (!Number.isFinite(value) || value < 0 || value > subject.totalMarks) {
            throw new BadRequestException(
              `Marks must be between 0 and ${subject.totalMarks}.`,
            );
          }
          marks = value;
        }
        return { studentId, marks, absent, remarks };
      });

      await this.prisma.runInTransaction(async (tx) => {
        for (const record of records) {
          await tx.examMark.upsert({
            where: {
              examSubjectId_studentId: {
                examSubjectId: subject.id,
                studentId: record.studentId,
              },
            },
            update: {
              marks: record.marks,
              absent: record.absent,
              remarks: record.remarks,
            },
            create: {
              examId: exam.id,
              examSubjectId: subject.id,
              studentId: record.studentId,
              marks: record.marks,
              absent: record.absent,
              remarks: record.remarks,
            },
          });
        }
      });

      const submitted = dto.submitted === true;
      return {
        statusCode: HttpStatus.OK,
        message: submitted
          ? 'Marks submitted successfully.'
          : 'Draft saved successfully.',
        data: { saved: records.length, submitted },
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async results(
    examId: string,
    query: FindExamResultsQueryDto,
    schoolId: string,
  ): Promise<ExamResultsResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const exam = await this.findExamOrThrow(examId, schoolId);

      const classSection = query.classSectionId?.trim()
        ? await this.resolveExamClassSection(
            exam,
            query.classSectionId,
            schoolId,
          )
        : await this.resolveDefaultClassSection(exam, schoolId);

      const limit = query.limit ?? DEFAULT_RESULTS_LIMIT;
      const offset = query.offset ?? 0;

      if (!classSection) {
        return {
          statusCode: HttpStatus.OK,
          message: 'Results retrieved successfully.',
          data: [],
          total: 0,
          summary: { className: '', passed: 0, failed: 0, totalStudents: 0 },
        };
      }

      const classSectionLabel = this.classSectionLabel(classSection);
      const students = await this.prisma.student.findMany({
        where: {
          schoolId,
          status: StudentStatus.ACTIVE,
          classSectionId: classSection.id,
        },
        select: { id: true, firstName: true, lastName: true, roll: true },
      });
      const studentIds = students.map((student) => student.id);
      const marks = studentIds.length
        ? await this.prisma.examMark.findMany({
            where: { examId: exam.id, studentId: { in: studentIds } },
            select: {
              studentId: true,
              examSubjectId: true,
              marks: true,
              absent: true,
            },
          })
        : [];

      const cohort = this.buildCohortRows(exam, students, marks);
      const summary = {
        className: classSectionLabel,
        passed: cohort.filter((row) => row.result === 'Pass').length,
        failed: cohort.filter((row) => row.result === 'Fail').length,
        totalStudents: cohort.length,
      };

      let rows: ExamResultRowDto[] = cohort.map((row) => ({
        id: row.student.id,
        studentId: row.student.id,
        rank: row.rank,
        name: `${row.student.firstName} ${row.student.lastName}`.trim(),
        roll: row.student.roll,
        total: row.total,
        maximum: row.maximum,
        percentage: row.percentage,
        grade: row.grade,
        result: row.result,
      }));

      if (query.result) {
        rows = rows.filter((row) => row.result === query.result);
      }
      const search = query.searchKey?.trim().toLowerCase();
      if (search) {
        rows = rows.filter(
          (row) =>
            row.name.toLowerCase().includes(search) ||
            row.roll.toLowerCase().includes(search),
        );
      }

      const sort = query.sort ?? 'rank';
      if (sort === 'percentage') {
        rows.sort(
          (a, b) =>
            b.percentage - a.percentage ||
            b.total - a.total ||
            a.name.localeCompare(b.name),
        );
      } else if (sort === 'name') {
        rows.sort((a, b) => a.name.localeCompare(b.name));
      } else {
        rows.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
      }

      const total = rows.length;
      const data = rows.slice(offset, offset + limit);

      return {
        statusCode: HttpStatus.OK,
        message: 'Results retrieved successfully.',
        data,
        total,
        summary,
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async publish(
    examId: string,
    dto: PublishExamResultsDto,
    schoolId: string,
  ): Promise<ExamFindOneResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const exam = await this.findExamOrThrow(examId, schoolId);

      const updated = await this.prisma.exam.update({
        where: { id: exam.id },
        data: {
          isPublished: true,
          publishedAt: exam.publishedAt ?? new Date(),
          ...(dto.notifyParents !== undefined && {
            notifyParents: dto.notifyParents,
          }),
        },
        include: examInclude,
      });

      const statuses = await this.resolveStatuses([updated], schoolId);
      return {
        statusCode: HttpStatus.OK,
        message: 'Results published successfully.',
        data: this.toExamDto(updated, statuses.get(updated.id) ?? 'Scheduled'),
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async resultCard(
    examId: string,
    studentId: string,
    schoolId: string,
  ): Promise<ResultCardResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const exam = await this.findExamOrThrow(examId, schoolId);

      const student = await this.prisma.student.findUnique({
        where: { id: studentId, schoolId },
        include: {
          class: true,
          classSection: { include: { section: true } },
        },
      });
      if (!student) {
        throw new NotFoundException(`Student with ID "${studentId}" was not found.`);
      }

      const examClassIds = new Set(exam.classes.map((c) => c.classId));
      if (!examClassIds.has(student.classId)) {
        throw new BadRequestException('Student is not enrolled in this exam.');
      }

      const school = await this.requireSchool(schoolId);

      const cohortStudents = await this.prisma.student.findMany({
        where: {
          schoolId,
          status: StudentStatus.ACTIVE,
          classId: student.classId,
          classSectionId: student.classSectionId,
        },
        select: { id: true, firstName: true, lastName: true, roll: true },
      });
      if (!cohortStudents.some((item) => item.id === student.id)) {
        cohortStudents.push({
          id: student.id,
          firstName: student.firstName,
          lastName: student.lastName,
          roll: student.roll,
        });
      }
      const cohortIds = cohortStudents.map((item) => item.id);

      const marks = await this.prisma.examMark.findMany({
        where: { examId: exam.id, studentId: { in: cohortIds } },
        select: {
          studentId: true,
          examSubjectId: true,
          marks: true,
          absent: true,
          remarks: true,
        },
      });

      const cohort = this.buildCohortRows(exam, cohortStudents, marks);
      const studentRow = cohort.find((row) => row.student.id === student.id);
      if (!studentRow) {
        throw new NotFoundException('Result not found for this student.');
      }

      const studentMarks = marks.filter(
        (mark) => mark.studentId === student.id,
      );

      const classSection = student.classSection
        ? {
            id: student.classSection.id,
            classId: student.classId,
            class: student.class,
            section: student.classSection.section,
          }
        : null;
      const classLabel = classSection
        ? this.classSectionLabel(classSection)
        : this.withClassPrefix(student.class.name);

      return {
        statusCode: HttpStatus.OK,
        message: 'Result card retrieved successfully.',
        data: this.buildResultCardData({
          exam,
          school,
          student: {
            id: student.id,
            name: `${student.firstName} ${student.lastName}`.trim(),
            roll: student.roll,
            guardian: student.guardian,
            className: this.withClassPrefix(student.class.name),
            sectionName: student.classSection?.section.name ?? null,
            classLabel,
          },
          row: studentRow,
          cohortSize: cohort.length,
          marks: studentMarks,
        }),
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async resultCards(
    examId: string,
    classSectionId: string | undefined,
    schoolId: string,
  ): Promise<ResultCardsResponseDto> {
    try {
      this.ensureSchoolContext(schoolId);
      const exam = await this.findExamOrThrow(examId, schoolId);
      const classSection = classSectionId?.trim()
        ? await this.resolveExamClassSection(exam, classSectionId, schoolId)
        : await this.resolveDefaultClassSection(exam, schoolId);
      if (!classSection) {
        return {
          statusCode: HttpStatus.OK,
          message: 'Result cards retrieved successfully.',
          data: [],
        };
      }

      const school = await this.requireSchool(schoolId);
      const students = await this.prisma.student.findMany({
        where: {
          schoolId,
          status: StudentStatus.ACTIVE,
          classId: classSection.classId,
          classSectionId: classSection.id,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          roll: true,
          guardian: true,
        },
        orderBy: { roll: 'asc' },
      });
      const studentById = new Map(students.map((item) => [item.id, item]));

      const marks = await this.prisma.examMark.findMany({
        where: {
          examId: exam.id,
          studentId: { in: students.map((item) => item.id) },
        },
        select: {
          studentId: true,
          examSubjectId: true,
          marks: true,
          absent: true,
          remarks: true,
        },
      });
      const marksByStudent = new Map<string, CohortMark[]>();
      for (const mark of marks) {
        const list = marksByStudent.get(mark.studentId) ?? [];
        list.push(mark);
        marksByStudent.set(mark.studentId, list);
      }

      const cohort = this.buildCohortRows(exam, students, marks);
      const className = this.withClassPrefix(classSection.class.name);
      const sectionName = classSection.section.name;
      const classLabel = this.classSectionLabel(classSection);

      const cards = cohort.map((row) => {
        const student = studentById.get(row.student.id);
        return this.buildResultCardData({
          exam,
          school,
          student: {
            id: row.student.id,
            name: `${row.student.firstName} ${row.student.lastName}`.trim(),
            roll: row.student.roll,
            guardian: student?.guardian ?? '',
            className,
            sectionName,
            classLabel,
          },
          row,
          cohortSize: cohort.length,
          marks: marksByStudent.get(row.student.id) ?? [],
        });
      });

      return {
        statusCode: HttpStatus.OK,
        message: 'Result cards retrieved successfully.',
        data: cards,
      };
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  private buildResultCardData(input: {
    exam: ExamWithRelations;
    school: {
      name: string;
      address: string | null;
      phone: string | null;
      logo: string | null;
    };
    student: ResultCardStudentDto;
    row: CohortRow;
    cohortSize: number;
    marks: CohortMark[];
  }): ResultCardDataDto {
    const { exam, school, student, row, cohortSize, marks } = input;
    const markBySubject = new Map(
      marks.map((mark) => [mark.examSubjectId, mark]),
    );

    const subjects = exam.subjects.map((subject) => {
      const mark = markBySubject.get(subject.id);
      const absent = mark?.absent ?? false;
      const obtained =
        !absent && mark?.marks !== null && mark?.marks !== undefined
          ? Number(mark.marks)
          : 0;
      const subjectPercentage =
        subject.totalMarks > 0 ? (obtained / subject.totalMarks) * 100 : 0;
      return {
        subject: subject.subjectName,
        total: subject.totalMarks,
        passing: subject.passingMarks,
        obtained,
        absent,
        grade: gradeFor(subjectPercentage),
      };
    });

    const remarks = [
      ...new Set(
        marks
          .map((mark) => mark.remarks?.trim())
          .filter((remark): remark is string => Boolean(remark)),
      ),
    ].join(', ');

    return {
      school: {
        name: school.name,
        address: school.address,
        phone: school.phone,
        logo: school.logo,
      },
      exam: {
        id: exam.id,
        name: exam.name,
        type: EXAM_TYPE_FROM_DB[exam.type],
        term: exam.term,
        academicYear: exam.academicYear,
      },
      student,
      subjects,
      totals: {
        total: row.maximum,
        obtained: row.total,
        percentage: row.percentage,
        grade: row.grade,
        result: row.result,
        rank: exam.showRank ? row.rank : null,
        totalStudents: cohortSize,
      },
      remarks: remarks || null,
      showRank: exam.showRank,
      isPublished: exam.isPublished,
    };
  }

  private async requireSchool(schoolId: string) {
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true, address: true, phone: true, logo: true },
    });
    if (!school) {
      throw new NotFoundException('School not found.');
    }
    return school;
  }

  private async findExamOrThrow(
    id: string,
    schoolId: string,
  ): Promise<ExamWithRelations> {
    const exam = await this.prisma.exam.findUnique({
      where: { id, schoolId },
      include: examInclude,
    });
    if (!exam) {
      throw new NotFoundException(`Exam with ID "${id}" was not found.`);
    }
    return exam;
  }

  private async resolveStatuses(
    exams: ExamWithRelations[],
    schoolId: string,
  ): Promise<Map<string, ExamStatusValue>> {
    const statuses = new Map<string, ExamStatusValue>();
    const pending: ExamWithRelations[] = [];
    const today = todayDateString();

    for (const exam of exams) {
      if (exam.isPublished) {
        statuses.set(exam.id, 'Results published');
        continue;
      }
      const start = formatDateOnly(exam.startDate);
      const end = formatDateOnly(exam.endDate);
      if (today < start) {
        statuses.set(exam.id, 'Scheduled');
        continue;
      }
      if (today <= end) {
        statuses.set(exam.id, 'Ongoing');
        continue;
      }
      pending.push(exam);
    }

    if (!pending.length) return statuses;

    const examIds = pending.map((exam) => exam.id);
    const classIds = [
      ...new Set(pending.flatMap((exam) => exam.classes.map((c) => c.classId))),
    ];

    const studentCounts = classIds.length
      ? await this.prisma.student.groupBy({
          by: ['classId'],
          where: {
            schoolId,
            status: StudentStatus.ACTIVE,
            classId: { in: classIds },
          },
          _count: { _all: true },
        })
      : [];
    const markCounts = await this.prisma.examMark.groupBy({
      by: ['examId'],
      where: {
        examId: { in: examIds },
        OR: [{ absent: true }, { marks: { not: null } }],
      },
      _count: { _all: true },
    });

    const studentsByClass = new Map(
      studentCounts.map((row) => [row.classId, row._count._all]),
    );
    const marksByExam = new Map(
      markCounts.map((row) => [row.examId, row._count._all]),
    );

    for (const exam of pending) {
      const activeStudents = exam.classes.reduce(
        (sum, item) => sum + (studentsByClass.get(item.classId) ?? 0),
        0,
      );
      const expected = activeStudents * exam.subjects.length;
      const actual = marksByExam.get(exam.id) ?? 0;
      statuses.set(
        exam.id,
        expected > 0 && actual < expected ? 'Marks pending' : 'Completed',
      );
    }

    return statuses;
  }

  private toExamDto(exam: ExamWithRelations, status: string): ExamDto {
    const classSections: ExamClassSectionOptionDto[] = exam.classes.flatMap(
      (examClass) =>
        examClass.class.sections.map((section) =>
          this.toClassSectionOption({
            id: section.id,
            classId: examClass.classId,
            class: examClass.class,
            section: section.section,
          }),
        ),
    );

    return {
      id: exam.id,
      name: exam.name,
      type: EXAM_TYPE_FROM_DB[exam.type],
      term: exam.term,
      academicYear: exam.academicYear,
      startDate: exam.startDate,
      endDate: exam.endDate,
      classIds: exam.classes.map((item) => item.classId),
      classes: exam.classes
        .map((item) => this.withClassPrefix(item.class.name))
        .join(', '),
      classSections,
      subjects: exam.subjects.length,
      dateSheet: exam.subjects.map((subject) =>
        this.toDateSheetItem(subject),
      ),
      status,
      passingPercentage: exam.passingPercentage,
      gradingScale: GRADING_FROM_DB[exam.gradingScale],
      showRank: exam.showRank,
      notifyParents: exam.notifyParents,
      isPublished: exam.isPublished,
      publishedAt: exam.publishedAt,
      createdAt: exam.createdAt,
      updatedAt: exam.updatedAt,
    };
  }

  private toDateSheetItem(subject: ExamSubjectRow): ExamDateSheetItemDto {
    return {
      id: subject.id,
      subjectId: subject.subjectId,
      subject: subject.subjectName,
      date: formatDateOnly(subject.date),
      startTime: subject.startTime,
      totalMarks: subject.totalMarks,
      passingMarks: subject.passingMarks,
    };
  }

  private toClassSectionOption(classSection: {
    id: string;
    classId: string;
    class: { name: string };
    section: { name: string };
  }): ExamClassSectionOptionDto {
    const className = this.withClassPrefix(classSection.class.name);
    const sectionName = classSection.section.name;
    return {
      id: classSection.id,
      classId: classSection.classId,
      className,
      sectionName,
      label: `${className}-${sectionName}`,
    };
  }

  private classSectionLabel(classSection: {
    class: { name: string };
    section: { name: string };
  }): string {
    return `${this.withClassPrefix(classSection.class.name)}-${classSection.section.name}`;
  }

  private withClassPrefix(name: string): string {
    const trimmed = name.trim();
    return /^class\b/i.test(trimmed) ? trimmed : `Class ${trimmed}`;
  }

  private async validateClasses(
    classIds: string[],
    schoolId: string,
  ): Promise<string[]> {
    const normalized = (classIds ?? [])
      .map((id) => id?.trim())
      .filter((id): id is string => Boolean(id));
    if (!normalized.length) {
      throw new BadRequestException('Select at least one class.');
    }
    if (new Set(normalized).size !== normalized.length) {
      throw new BadRequestException('Each class can only be added once.');
    }
    const available = await this.prisma.class.findMany({
      where: { id: { in: normalized }, schoolId },
      select: { id: true },
    });
    if (available.length !== normalized.length) {
      throw new BadRequestException('Select valid classes for this school.');
    }
    return normalized;
  }

  private async validateDateSheet(
    entries: CreateExamDto['dateSheet'],
    schoolId: string,
  ) {
    if (!entries?.length) {
      throw new BadRequestException('Add at least one date sheet subject.');
    }
    const subjectIds = entries.map((entry) => entry.subjectId?.trim());
    if (subjectIds.some((id) => !id)) {
      throw new BadRequestException(
        'Select a subject for every date sheet row.',
      );
    }
    const normalizedIds = subjectIds as string[];
    if (new Set(normalizedIds).size !== normalizedIds.length) {
      throw new BadRequestException('Each subject can only be added once.');
    }
    const subjects = await this.prisma.subject.findMany({
      where: { id: { in: normalizedIds }, schoolId },
      select: { id: true, name: true },
    });
    const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
    if (subjects.length !== normalizedIds.length) {
      throw new BadRequestException('Select valid subjects for this school.');
    }

    return entries.map((entry) => {
      const subjectId = entry.subjectId.trim();
      const subject = subjectById.get(subjectId);
      if (!subject) {
        throw new BadRequestException('Select valid subjects for this school.');
      }
      if (entry.passingMarks > entry.totalMarks) {
        throw new BadRequestException(
          `Passing marks cannot exceed total marks for ${subject.name}.`,
        );
      }
      return {
        subjectId,
        subjectName: subject.name,
        date: parseDateOnly(entry.date, 'Date sheet date'),
        startTime: entry.startTime,
        totalMarks: entry.totalMarks,
        passingMarks: entry.passingMarks,
      };
    });
  }

  private dateSheetSignature(
    entries: {
      subjectId: string | null;
      date: Date;
      startTime: string;
      totalMarks: number;
      passingMarks: number;
    }[],
  ): string {
    return entries
      .map((entry) =>
        [
          entry.subjectId ?? '',
          formatDateOnly(entry.date),
          entry.startTime,
          entry.totalMarks,
          entry.passingMarks,
        ].join('|'),
      )
      .join(';');
  }

  private resolveExamSubject(
    exam: ExamWithRelations,
    examSubjectId: string,
  ): ExamSubjectRow {
    if (!examSubjectId?.trim()) {
      throw new BadRequestException('Subject is required.');
    }
    const subject = exam.subjects.find(
      (item) => item.id === examSubjectId.trim(),
    );
    if (!subject) {
      throw new BadRequestException('Select a valid subject for this exam.');
    }
    return subject;
  }

  private async resolveExamClassSection(
    exam: ExamWithRelations,
    classSectionId: string,
    schoolId: string,
  ) {
    if (!classSectionId?.trim()) {
      throw new BadRequestException('Class section is required.');
    }
    const classSection = await this.prisma.classSection.findUnique({
      where: { id: classSectionId.trim() },
      select: {
        id: true,
        classId: true,
        class: { select: { name: true, schoolId: true } },
        section: { select: { name: true } },
      },
    });
    const examClassIds = new Set(exam.classes.map((item) => item.classId));
    if (
      !classSection ||
      classSection.class.schoolId !== schoolId ||
      !examClassIds.has(classSection.classId)
    ) {
      throw new BadRequestException(
        'Select a valid class section for this exam.',
      );
    }
    return classSection;
  }

  private async resolveDefaultClassSection(
    exam: ExamWithRelations,
    schoolId: string,
  ) {
    const examClassIds = exam.classes.map((item) => item.classId);
    if (!examClassIds.length) return null;
    return this.prisma.classSection.findFirst({
      where: { classId: { in: examClassIds }, class: { schoolId } },
      select: {
        id: true,
        classId: true,
        class: { select: { name: true, schoolId: true } },
        section: { select: { name: true } },
      },
      orderBy: [{ class: { name: 'asc' } }, { section: { name: 'asc' } }],
    });
  }

  private buildCohortRows(
    exam: {
      subjects: { id: string; totalMarks: number; passingMarks: number }[];
      passingPercentage: number;
    },
    students: CohortStudent[],
    marks: CohortMark[],
  ): CohortRow[] {
    const markByKey = new Map(
      marks.map((mark) => [
        `${mark.studentId}|${mark.examSubjectId}`,
        mark,
      ]),
    );
    const maximum = exam.subjects.reduce(
      (sum, subject) => sum + subject.totalMarks,
      0,
    );

    const rows = students.map((student) => {
      let total = 0;
      let anySubjectFail = false;

      for (const subject of exam.subjects) {
        const mark = markByKey.get(`${student.id}|${subject.id}`);
        const absent = mark?.absent ?? false;
        const raw = mark?.marks ?? null;
        const obtained = !absent && raw !== null ? Number(raw) : 0;
        total += obtained;
        if (absent || raw === null || obtained < subject.passingMarks) {
          anySubjectFail = true;
        }
      }

      const percentage = maximum > 0 ? roundTo((total / maximum) * 100, 2) : 0;
      const passed =
        maximum > 0 &&
        !anySubjectFail &&
        percentage >= exam.passingPercentage;

      return {
        student,
        total,
        maximum,
        percentage,
        grade: gradeFor(percentage),
        result: (passed ? 'Pass' : 'Fail') as 'Pass' | 'Fail',
        rank: 0,
      };
    });

    rows.sort(
      (a, b) =>
        b.total - a.total ||
        `${a.student.firstName} ${a.student.lastName}`.localeCompare(
          `${b.student.firstName} ${b.student.lastName}`,
        ),
    );

    let previousTotal: number | null = null;
    let previousRank = 0;
    rows.forEach((row, index) => {
      if (previousTotal !== null && row.total === previousTotal) {
        row.rank = previousRank;
      } else {
        row.rank = index + 1;
        previousRank = row.rank;
        previousTotal = row.total;
      }
    });

    return rows;
  }

  private async isSuperAdmin(roleId?: string): Promise<boolean> {
    if (!roleId) return false;
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      select: { slug: true },
    });
    return role?.slug === 'super_admin';
  }

  private ensureSchoolContext(schoolId: string): void {
    if (!schoolId?.trim()) {
      throw new BadRequestException('School context is required.');
    }
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof HttpException) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2003') {
        throw new BadRequestException(
          'Invalid school, class, or subject reference for exam.',
        );
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('Exam record was not found.');
      }
    }
    throw new InternalServerErrorException('Exam operation failed.');
  }
}

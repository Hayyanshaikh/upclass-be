import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.ts';
import { FeePaymentMethod } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';
import type {
  CreateNotificationPayload,
  CronJobResultDto,
  NotificationEvent,
} from '../notifications/notifications.service.ts';
import { FEES_PERMISSIONS } from './entities/fees.permission.ts';
import { CollectFeeDto, FindFeesQueryDto } from './dto/fees.dto.ts';
import type {
  FeePaymentMethodValue,
  FeeStatusValue,
} from './dto/fees.dto.ts';
import {
  FeeDetailDto,
  FeeDetailResponseDto,
  FeePaymentSummaryDto,
  FeeReceiptDto,
  FeeReceiptResponseDto,
  FeesListResponseDto,
  FeeRowDto,
  OutstandingFeesResponseDto,
  OutstandingFeeRowDto,
} from './dto/fees-response.dto.ts';

const DEFAULT_LIMIT = 50;
const OUTSTANDING_MONTHS = 12;
const DAY_MS = 86_400_000;

const PAYMENT_METHOD_TO_DB: Record<FeePaymentMethodValue, FeePaymentMethod> = {
  Cash: FeePaymentMethod.CASH,
  'Bank transfer': FeePaymentMethod.BANK_TRANSFER,
  Card: FeePaymentMethod.CARD,
  Cheque: FeePaymentMethod.CHEQUE,
  Online: FeePaymentMethod.ONLINE,
};

const PAYMENT_METHOD_FROM_DB: Record<string, FeePaymentMethodValue> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer',
  CARD: 'Card',
  CHEQUE: 'Cheque',
  ONLINE: 'Online',
};

const KIND_FROM_DB: Record<string, string> = {
  MONTHLY: 'Monthly',
  YEARLY: 'Yearly',
  ONE_TIME: 'One-time',
};

type StudentFeeWithRelations = Prisma.StudentFeeGetPayload<{
  include: {
    student: {
      include: {
        class: true;
        classSection: { include: { section: true } };
      };
    };
    feeStructure: true;
  };
}>;

type PaymentWithRelations = Prisma.FeePaymentGetPayload<{
  include: {
    school: true;
    student: {
      include: {
        class: true;
        classSection: { include: { section: true } };
      };
    };
    lines: {
      include: {
        studentFee: {
          include: { feeStructure: { include: { feeHeads: true } } };
        };
      };
    };
  };
}>;

type FeeEvaluation = {
  balance: number;
  status: FeeStatusValue;
  applicableFine: number;
};

export type FeesDashboardSummary = {
  period: string;
  expected: number;
  collected: number;
  outstanding: number;
  collectionRate: number;
  students: number;
  fullyPaid: number;
  overdueStudents: number;
  overdueAmount: number;
};

type FeeEvaluationInput = {
  total: Prisma.Decimal | number;
  paid: Prisma.Decimal | number;
  discount: Prisma.Decimal | number;
  dueDate: Date;
  feeStructure?: {
    lateFine: Prisma.Decimal | number;
    gracePeriod: number;
  } | null;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

@Injectable()
export class FeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private readonly feeInclude = {
    student: {
      include: {
        class: true,
        classSection: { include: { section: true } },
      },
    },
    feeStructure: true,
  } satisfies Prisma.StudentFeeInclude;

  private readonly paymentInclude = {
    school: true,
    student: {
      include: {
        class: true,
        classSection: { include: { section: true } },
      },
    },
    lines: {
      include: {
        studentFee: {
          include: { feeStructure: { include: { feeHeads: true } } },
        },
      },
    },
  } satisfies Prisma.FeePaymentInclude;

  async findAll(
    query: FindFeesQueryDto,
    schoolId: string,
  ): Promise<FeesListResponseDto> {
    this.ensureSchoolContext(schoolId);

    const period = query.period ?? this.currentPeriod();
    const { limit = DEFAULT_LIMIT, offset = 0 } = query;
    const search = query.search?.trim();

    await this.ensurePeriodRecords(schoolId, period, query.classId);

    const where: Prisma.StudentFeeWhereInput = {
      schoolId,
      period,
      student: {
        schoolId,
        ...(query.classId && { classId: query.classId }),
        AND: [
          {
            OR: [
              { admissionDate: null },
              { admissionDate: { lt: this.periodEndExclusive(period) } },
            ],
          },
          ...(search
            ? [
                {
                  OR: [
                    { firstName: { contains: search, mode: 'insensitive' as const } },
                    { lastName: { contains: search, mode: 'insensitive' as const } },
                    { roll: { contains: search, mode: 'insensitive' as const } },
                  ],
                },
              ]
            : []),
        ],
      },
    };

    try {
      const records = await this.prisma.studentFee.findMany({
        where,
        include: this.feeInclude,
        orderBy: [{ student: { roll: 'asc' } }, { id: 'asc' }],
      });

      const rows = this.groupedRows(records);
      const filtered = query.status
        ? rows.filter((row) => row.status === query.status)
        : rows;

      const page = filtered.slice(offset, offset + limit);
      await this.attachOverallStatus(page, schoolId);

      return {
        data: page,
        total: filtered.length,
        summary: this.buildSummary(filtered),
        message: 'Fees retrieved successfully.',
        statusCode: HttpStatus.OK,
      };
    } catch {
      throw new InternalServerErrorException('Failed to retrieve fees.');
    }
  }

  async dashboardSummary(schoolId: string): Promise<FeesDashboardSummary> {
    this.ensureSchoolContext(schoolId);

    const period = this.currentPeriod();
    await this.ensurePeriodRecords(schoolId, period);

    const records = await this.prisma.studentFee.findMany({
      where: {
        schoolId,
        period,
        student: {
          schoolId,
          OR: [
            { admissionDate: null },
            { admissionDate: { lt: this.periodEndExclusive(period) } },
          ],
        },
      },
      include: this.feeInclude,
    });

    const rows = this.groupedRows(records);
    const summary = this.buildSummary(rows);
    const overdueRows = rows.filter((row) => row.status === 'Overdue');

    return {
      period,
      expected: summary.totalExpected,
      collected: summary.totalCollected,
      outstanding: summary.totalOutstanding,
      collectionRate:
        summary.totalExpected > 0
          ? Math.min(
              100,
              Math.round(
                (summary.totalCollected / summary.totalExpected) * 100,
              ),
            )
          : 0,
      students: rows.length,
      fullyPaid: summary.paidCount,
      overdueStudents: overdueRows.length,
      overdueAmount: round2(
        overdueRows.reduce((sum, row) => sum + row.balance, 0),
      ),
    };
  }

  async findOne(
    id: string,
    schoolId: string,
  ): Promise<FeeDetailResponseDto> {
    this.ensureSchoolContext(schoolId);

    const record = await this.prisma.studentFee.findFirst({
      where: { id, schoolId },
      include: {
        ...this.feeInclude,
        paymentLines: {
          include: { payment: true },
          orderBy: { payment: { paidAt: 'desc' } },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Fee record not found.');
    }

    const row = this.toRow(record);
    await this.attachOverallStatus([row], schoolId);

    const detail: FeeDetailDto = {
      ...row,
      payments: record.paymentLines.map((line) => ({
        id: line.payment.id,
        receiptNo: line.payment.receiptNo,
        amount: Number(line.payment.amount),
        discount: Number(line.payment.discount),
        lateFine: Number(line.payment.lateFine),
        method: PAYMENT_METHOD_FROM_DB[line.payment.method] ?? 'Cash',
        paidAt: line.payment.paidAt,
        reference: line.payment.reference,
        remarks: line.payment.remarks,
      })),
    };

    return {
      statusCode: HttpStatus.OK,
      message: 'Fee details retrieved successfully.',
      data: detail,
    };
  }

  async findGrouped(
    dto: { studentId: string; period: string },
    schoolId: string,
  ): Promise<FeeDetailResponseDto> {
    this.ensureSchoolContext(schoolId);

    const records = await this.prisma.studentFee.findMany({
      where: {
        schoolId,
        studentId: dto.studentId,
        period: dto.period,
      },
      include: {
        ...this.feeInclude,
        paymentLines: {
          include: { payment: true },
          orderBy: { payment: { paidAt: 'desc' } },
        },
      },
    });

    if (!records.length) {
      throw new NotFoundException('Fee record not found.');
    }

    const row = this.toGroupedRow(records);
    await this.attachOverallStatus([row], schoolId);
    const payments = new Map<string, FeePaymentSummaryDto>();
    for (const record of records) {
      for (const line of record.paymentLines) {
        if (payments.has(line.payment.id)) continue;
        payments.set(line.payment.id, {
          id: line.payment.id,
          receiptNo: line.payment.receiptNo,
          amount: Number(line.payment.amount),
          discount: Number(line.payment.discount),
          lateFine: Number(line.payment.lateFine),
          method: PAYMENT_METHOD_FROM_DB[line.payment.method] ?? 'Cash',
          paidAt: line.payment.paidAt,
          reference: line.payment.reference,
          remarks: line.payment.remarks,
        });
      }
    }

    return {
      statusCode: HttpStatus.OK,
      message: 'Fee details retrieved successfully.',
      data: {
        ...row,
        payments: [...payments.values()].sort(
          (a, b) => b.paidAt.getTime() - a.paidAt.getTime(),
        ),
      },
    };
  }

  async outstanding(
    studentId: string,
    schoolId: string,
  ): Promise<OutstandingFeesResponseDto> {
    this.ensureSchoolContext(schoolId);

    const student = await this.ensureStudentMonths(
      studentId,
      schoolId,
      OUTSTANDING_MONTHS,
    );

    const admissionPeriod = student.admissionDate
      ? this.periodOf(student.admissionDate)
      : null;

    const records = await this.prisma.studentFee.findMany({
      where: {
        schoolId,
        studentId: student.id,
        ...(admissionPeriod && { period: { gte: admissionPeriod } }),
      },
      include: { feeStructure: { include: { feeHeads: true } } },
      orderBy: { period: 'asc' },
    });

    const rows: OutstandingFeeRowDto[] = records
      .map((record) => ({
        record,
        evaluation: this.evaluateFee(record),
      }))
      .filter(({ evaluation }) => evaluation.balance > 0)
      .map(({ record, evaluation }) => ({
        id: record.id,
        period: record.period,
        kind: KIND_FROM_DB[record.kind] ?? 'Monthly',
        heads: (record.feeStructure?.feeHeads ?? [])
          .filter((head) => head.billingType === record.kind)
          .map((head) => head.name),
        total: Number(record.total),
        paid: Number(record.paid),
        discount: Number(record.discount),
        balance: evaluation.balance,
        lateFine: evaluation.applicableFine,
        status: evaluation.status,
        dueDate: record.dueDate,
      }));

    return {
      student: {
        id: student.id,
        name: `${student.firstName} ${student.lastName}`.trim(),
        roll: student.roll,
        className: student.class.name,
        sectionName: student.classSection?.section.name ?? null,
        guardian: student.guardian,
        phone: student.phone,
      },
      data: rows,
      message: 'Outstanding fees retrieved successfully.',
      statusCode: HttpStatus.OK,
    };
  }

  async collect(
    dto: CollectFeeDto,
    schoolId: string,
    actorId?: string,
  ): Promise<FeeReceiptResponseDto> {
    this.ensureSchoolContext(schoolId);

    const uniqueIds = [...new Set(dto.studentFeeIds)];
    const records = await this.prisma.studentFee.findMany({
      where: {
        id: { in: uniqueIds },
        schoolId,
        studentId: dto.studentId,
      },
      include: { feeStructure: true },
    });

    if (records.length !== uniqueIds.length) {
      throw new BadRequestException(
        'One or more selected fee months were not found for this student.',
      );
    }

    const evaluated = records.map((record) => ({
      record,
      ...this.evaluateFee(record),
    }));

    if (evaluated.some(({ balance }) => balance <= 0)) {
      throw new BadRequestException(
        'One or more selected months are already fully paid.',
      );
    }

    const grossValues = evaluated.map(
      ({ balance, applicableFine }) => round2(balance + applicableFine),
    );
    const totalGross = round2(
      grossValues.reduce((sum, value) => sum + value, 0),
    );
    if (totalGross <= 0) {
      throw new BadRequestException(
        'Nothing to collect for the selected months.',
      );
    }

    const requestedDiscount = round2(Math.max(0, dto.discount ?? 0));
    const totalDiscount = Math.min(requestedDiscount, totalGross);

    let allocated = 0;
    const lines = evaluated.map(({ record, balance, applicableFine }, index) => {
      const gross = grossValues[index];
      const isLast = index === evaluated.length - 1;
      const rawShare = isLast
        ? round2(totalDiscount - allocated)
        : round2(totalDiscount * (gross / totalGross));
      const cappedShare = Math.min(rawShare, balance + applicableFine);
      const discountShare = Math.min(cappedShare, balance);
      allocated = round2(allocated + cappedShare);

      return {
        studentFeeId: record.id,
        amount: round2(balance - discountShare + applicableFine),
        discount: discountShare,
        lateFine: applicableFine,
        paidIncrement: round2(balance - discountShare),
      };
    });

    const totalAmount = round2(
      lines.reduce((sum, line) => sum + line.amount, 0),
    );
    const totalFines = round2(
      lines.reduce((sum, line) => sum + line.lateFine, 0),
    );
    const paidAt = dto.paidAt
      ? new Date(`${dto.paidAt}T00:00:00.000Z`)
      : new Date();

    const paymentId = await this.createPaymentWithRetry({
      schoolId,
      studentId: dto.studentId,
      method: PAYMENT_METHOD_TO_DB[dto.method],
      totalAmount,
      totalDiscount: round2(
        lines.reduce((sum, line) => sum + line.discount, 0),
      ),
      totalFines,
      paidAt,
      reference: dto.reference?.trim() || null,
      remarks: dto.remarks?.trim() || null,
      lines,
    });

    const receipt = await this.getReceipt(paymentId, schoolId);
    await this.notifyFinanceUsers(
      'fee.payment_received',
      schoolId,
      actorId,
      {
        type: 'fee.payment_received',
        title: 'Fee payment received',
        message: `Rs. ${this.money(receipt.data.amount)} received from ${receipt.data.student.name}. Receipt ${receipt.data.receiptNo}.`,
        linkUrl: `/fees/receipt?paymentId=${receipt.data.id}`,
      },
      `fee_payment:${receipt.data.id}`,
    );
    return receipt;
  }

  async getReceipt(
    paymentId: string,
    schoolId: string,
  ): Promise<FeeReceiptResponseDto> {
    this.ensureSchoolContext(schoolId);

    const payment = await this.prisma.feePayment.findFirst({
      where: { id: paymentId, schoolId },
      include: this.paymentInclude,
    });

    if (!payment) {
      throw new NotFoundException('Fee payment not found.');
    }

    return {
      statusCode: HttpStatus.OK,
      message: 'Fee receipt retrieved successfully.',
      data: await this.toReceipt(payment),
    };
  }

  async removePayment(
    id: string,
    schoolId: string,
    actorId?: string,
  ): Promise<void> {
    this.ensureSchoolContext(schoolId);

    const payment = await this.prisma.feePayment.findFirst({
      where: { id, schoolId },
      include: {
        lines: true,
        student: { select: { firstName: true, lastName: true } },
      },
    });

    if (!payment) {
      throw new NotFoundException('Fee payment not found.');
    }

    try {
      await this.prisma.runInTransaction(async (tx) => {
        for (const line of payment.lines) {
          const fee = await tx.studentFee.findUnique({
            where: { id: line.studentFeeId },
            select: { paid: true, discount: true },
          });
          if (!fee) continue;

          const paidIncrement = round2(
            Number(line.amount) - Number(line.lateFine),
          );
          await tx.studentFee.update({
            where: { id: line.studentFeeId },
            data: {
              paid: Math.max(0, round2(Number(fee.paid) - paidIncrement)),
              discount: Math.max(
                0,
                round2(Number(fee.discount) - Number(line.discount)),
              ),
            },
          });
        }

        await tx.feePayment.delete({ where: { id: payment.id } });
      });
    } catch {
      throw new ConflictException('Failed to delete fee payment.');
    }

    const studentName =
      `${payment.student.firstName} ${payment.student.lastName}`.trim();
    await this.notifyFinanceUsers(
      'fee.payment_deleted',
      schoolId,
      actorId,
      {
        type: 'fee.payment_deleted',
        title: 'Fee payment deleted',
        message: `Receipt ${payment.receiptNo} deleted — Rs. ${this.money(Number(payment.amount))} reversed for ${studentName}.`,
        linkUrl: '/fees',
      },
      `fee_payment_deleted:${payment.id}`,
    );
  }

  async dueReminderDigest(): Promise<CronJobResultDto> {
    const period = this.currentPeriod();
    const dateKey = this.karachiDateKey();
    const today = this.startOfDay(dateKey);
    const horizon = new Date(today.getTime() + 4 * DAY_MS - 1);

    const schools = await this.prisma.school.findMany({
      where: { isActive: true },
      select: { id: true },
    });

    let notified = 0;

    for (const school of schools) {
      await this.ensurePeriodRecords(school.id, period);

      const records = await this.prisma.studentFee.findMany({
        where: {
          schoolId: school.id,
          period,
          dueDate: { gte: today, lte: horizon },
        },
        include: {
          feeStructure: { select: { lateFine: true, gracePeriod: true } },
        },
      });

      const pending = records.filter(
        (record) => this.evaluateFee(record).balance > 0.009,
      );
      if (!pending.length) continue;

      const students = new Set(pending.map((record) => record.studentId)).size;
      const total = round2(
        pending.reduce(
          (sum, record) => sum + this.evaluateFee(record).balance,
          0,
        ),
      );

      const recipients = await this.financeRecipients(school.id);
      if (!recipients.length) continue;

      await this.notificationsService.notify(
        'fee.due_reminder',
        recipients,
        {
          schoolId: school.id,
          type: 'fee.due_reminder',
          title: 'Fee payments due soon',
          message: `${students} student${
            students === 1 ? ' has' : 's have'
          } fees due in the next 3 days — Rs. ${this.money(total)} outstanding.`,
          linkUrl: '/fees',
        },
        { dedupeKey: `fee_due:${school.id}:${dateKey}` },
      );

      notified += recipients.length;
    }

    return {
      statusCode: HttpStatus.OK,
      message: 'Fee due reminders processed.',
      data: { notified },
    };
  }

  async overdueDigest(): Promise<CronJobResultDto> {
    const period = this.currentPeriod();
    const dateKey = this.karachiDateKey();

    const schools = await this.prisma.school.findMany({
      where: { isActive: true },
      select: { id: true },
    });

    let notified = 0;

    for (const school of schools) {
      await this.ensureSchoolMonths(school.id, OUTSTANDING_MONTHS);

      const records = await this.prisma.studentFee.findMany({
        where: { schoolId: school.id, period: { lte: period } },
        include: {
          feeStructure: { select: { lateFine: true, gracePeriod: true } },
        },
      });

      const overdue = records
        .map((record) => ({
          record,
          evaluation: this.evaluateFee(record),
        }))
        .filter(({ evaluation }) => evaluation.status === 'Overdue');
      if (!overdue.length) continue;

      const students = new Set(
        overdue.map(({ record }) => record.studentId),
      ).size;
      const total = round2(
        overdue.reduce((sum, { evaluation }) => sum + evaluation.balance, 0),
      );

      const recipients = await this.financeRecipients(school.id);
      if (!recipients.length) continue;

      await this.notificationsService.notify(
        'fee.overdue_digest',
        recipients,
        {
          schoolId: school.id,
          type: 'fee.overdue_digest',
          title: 'Overdue fees',
          message: `${students} student${
            students === 1 ? ' has' : 's have'
          } overdue fees — Rs. ${this.money(total)} outstanding.`,
          linkUrl: '/fees',
        },
        { dedupeKey: `fee_overdue:${school.id}:${dateKey}` },
      );

      notified += recipients.length;
    }

    return {
      statusCode: HttpStatus.OK,
      message: 'Fee overdue digests processed.',
      data: { notified },
    };
  }

  private async createPaymentWithRetry(input: {
    schoolId: string;
    studentId: string;
    method: FeePaymentMethod;
    totalAmount: number;
    totalDiscount: number;
    totalFines: number;
    paidAt: Date;
    reference: string | null;
    remarks: string | null;
    lines: {
      studentFeeId: string;
      amount: number;
      discount: number;
      lateFine: number;
      paidIncrement: number;
    }[];
  }): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await this.prisma.runInTransaction(async (tx) => {
          const receiptNo = await this.nextReceiptNo(tx, input.schoolId);

          const payment = await tx.feePayment.create({
            data: {
              schoolId: input.schoolId,
              studentId: input.studentId,
              receiptNo,
              amount: input.totalAmount,
              discount: input.totalDiscount,
              lateFine: input.totalFines,
              method: input.method,
              reference: input.reference,
              remarks: input.remarks,
              paidAt: input.paidAt,
              lines: {
                create: input.lines.map((line) => ({
                  studentFeeId: line.studentFeeId,
                  amount: line.amount,
                  discount: line.discount,
                  lateFine: line.lateFine,
                })),
              },
            },
          });

          for (const line of input.lines) {
            await tx.studentFee.update({
              where: { id: line.studentFeeId },
              data: {
                paid: { increment: line.paidIncrement },
                discount: { increment: line.discount },
              },
            });
          }

          return payment.id;
        });
      } catch (error) {
        if (this.isUniqueConstraintError(error) && attempt < 4) {
          continue;
        }
        if (this.isUniqueConstraintError(error)) {
          throw new ConflictException(
            'Could not generate a unique receipt number. Try again.',
          );
        }
        throw new InternalServerErrorException(
          'Failed to save fee payment.',
        );
      }
    }

    throw new InternalServerErrorException('Failed to save fee payment.');
  }

  private async nextReceiptNo(
    tx: Prisma.TransactionClient,
    schoolId: string,
  ): Promise<string> {
    const payments = await tx.feePayment.findMany({
      where: { schoolId },
      select: { receiptNo: true },
    });

    const highest = payments.reduce((max, payment) => {
      const parsed = Number(payment.receiptNo.replace(/\D/g, ''));
      return Number.isFinite(parsed) ? Math.max(max, parsed) : max;
    }, 0);

    return `FR-${String(highest + 1).padStart(4, '0')}`;
  }

  private async ensurePeriodRecords(
    schoolId: string,
    period: string,
    classId?: string,
  ) {
    const structures = await this.prisma.feeStructure.findMany({
      where: {
        schoolId,
        status: 'ACTIVE',
        ...(classId && { classId }),
      },
      include: { feeHeads: true },
    });
    const month = Number(period.slice(5, 7));

    for (const structure of structures) {
      const amounts = this.headAmounts(structure.feeHeads, month);
      if (!amounts.monthly && !amounts.yearly && !amounts.oneTime) continue;

      const students = await this.prisma.student.findMany({
        where: {
          schoolId,
          classId: structure.classId,
          status: 'ACTIVE',
          OR: [
            { admissionDate: null },
            { admissionDate: { lt: this.periodEndExclusive(period) } },
          ],
        },
        select: { id: true, admissionDate: true },
      });
      if (!students.length) continue;

      const data = students.flatMap((student) =>
        this.feeRowsFor(structure, student, period, amounts),
      );
      if (!data.length) continue;

      await this.prisma.studentFee.createMany({
        data,
        skipDuplicates: true,
      });
    }
  }

  private headAmounts(
    heads: {
      amount: Prisma.Decimal | number;
      billingType: string;
      applyMonth: number | null;
    }[],
    month: number,
  ) {
    let monthly = 0;
    let yearly = 0;
    let oneTime = 0;
    for (const head of heads) {
      const amount = Number(head.amount);
      if (head.billingType === 'YEARLY') {
        if (head.applyMonth === month) yearly += amount;
      } else if (head.billingType === 'ONE_TIME') {
        oneTime += amount;
      } else {
        monthly += amount;
      }
    }
    return {
      monthly: round2(monthly),
      yearly: round2(yearly),
      oneTime: round2(oneTime),
    };
  }

  private feeRowsFor(
    structure: { id: string; schoolId: string; dueDay: number },
    student: { id: string; admissionDate: Date | null },
    period: string,
    amounts: { monthly: number; yearly: number; oneTime: number },
  ): Prisma.StudentFeeCreateManyInput[] {
    const rows: Prisma.StudentFeeCreateManyInput[] = [];
    const base = {
      schoolId: structure.schoolId,
      studentId: student.id,
      feeStructureId: structure.id,
      period,
      dueDate: this.dueDateFor(period, structure.dueDay, student.admissionDate),
    };

    if (amounts.monthly > 0) {
      rows.push({ ...base, kind: 'MONTHLY', total: amounts.monthly });
    }
    if (amounts.yearly > 0) {
      rows.push({ ...base, kind: 'YEARLY', total: amounts.yearly });
    }
    const admissionPeriod = student.admissionDate
      ? this.periodOf(student.admissionDate)
      : null;
    if (amounts.oneTime > 0 && admissionPeriod === period) {
      rows.push({ ...base, kind: 'ONE_TIME', total: amounts.oneTime });
    }

    return rows;
  }

  private async ensureStudentMonths(
    studentId: string,
    schoolId: string,
    months: number,
  ) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, schoolId },
      include: {
        class: true,
        classSection: { include: { section: true } },
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found.');
    }

    const structure = await this.prisma.feeStructure.findFirst({
      where: {
        schoolId,
        classId: student.classId,
        status: 'ACTIVE',
      },
      include: { feeHeads: true },
    });

    if (!structure) return student;

    const admissionPeriod = student.admissionDate
      ? this.periodOf(student.admissionDate)
      : null;
    const periods = this.recentPeriods(months).filter(
      (period) => !admissionPeriod || period >= admissionPeriod,
    );
    if (!periods.length) return student;

    const data = periods.flatMap((period) =>
      this.feeRowsFor(
        structure,
        student,
        period,
        this.headAmounts(structure.feeHeads, Number(period.slice(5, 7))),
      ),
    );
    if (data.length) {
      await this.prisma.studentFee.createMany({
        data,
        skipDuplicates: true,
      });
    }

    if (admissionPeriod) {
      const expectedDueDate = this.dueDateFor(
        admissionPeriod,
        structure.dueDay,
        student.admissionDate,
      );
      await this.prisma.studentFee.updateMany({
        where: {
          studentId: student.id,
          period: admissionPeriod,
          dueDate: { lt: expectedDueDate },
        },
        data: { dueDate: expectedDueDate },
      });
    }

    return student;
  }

  private periodOf(date: Date): string {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  private periodEndExclusive(period: string): Date {
    const [year, month] = period.split('-').map(Number);
    return new Date(Date.UTC(year, month, 1));
  }

  private recentPeriods(count: number): string[] {
    const [year, month] = this.currentPeriod().split('-').map(Number);
    const periods: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const date = new Date(Date.UTC(year, month - 1 - index, 1));
      periods.push(
        `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`,
      );
    }
    return periods;
  }

  private currentPeriod(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
    }).format(new Date());
  }

  private dueDateFor(
    period: string,
    dueDay: number,
    admissionDate: Date | null,
  ): Date {
    const dueDate = this.buildDueDate(period, dueDay);
    if (!admissionDate) return dueDate;
    if (this.periodOf(admissionDate) !== period) return dueDate;

    const admissionDay = new Date(
      Date.UTC(
        admissionDate.getUTCFullYear(),
        admissionDate.getUTCMonth(),
        admissionDate.getUTCDate(),
      ),
    );
    return admissionDay > dueDate ? admissionDay : dueDate;
  }

  private buildDueDate(period: string, dueDay: number): Date {
    const [year, month] = period.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const day = Math.min(Math.max(dueDay, 1), daysInMonth);
    return new Date(Date.UTC(year, month - 1, day));
  }

  private evaluateFee(record: {
    total: Prisma.Decimal | number;
    paid: Prisma.Decimal | number;
    discount: Prisma.Decimal | number;
    dueDate: Date;
    feeStructure?: {
      lateFine: Prisma.Decimal | number;
      gracePeriod: number;
    } | null;
  }): FeeEvaluation {
    const total = Number(record.total);
    const paid = Number(record.paid);
    const discount = Number(record.discount);
    const balance = Math.max(0, round2(total - paid - discount));

    const grace = record.feeStructure?.gracePeriod ?? 0;
    const lateFine = Number(record.feeStructure?.lateFine ?? 0);
    const overdue =
      balance > 0.009 &&
      Date.now() > record.dueDate.getTime() + (grace + 1) * DAY_MS;

    let status: FeeStatusValue = 'Paid';
    if (balance > 0.009) {
      if (paid > 0 || discount > 0) {
        status = 'Partial';
      } else {
        status = overdue ? 'Overdue' : 'Pending';
      }
    }

    return {
      balance,
      status,
      applicableFine: overdue ? round2(lateFine) : 0,
    };
  }

  private toRow(record: StudentFeeWithRelations): FeeRowDto {
    const evaluation = this.evaluateFee(record);

    return {
      id: record.id,
      feeIds: [record.id],
      studentId: record.studentId,
      studentName: `${record.student.firstName} ${record.student.lastName}`.trim(),
      roll: record.student.roll,
      classId: record.student.classId,
      className: record.student.class.name,
      sectionName: record.student.classSection?.section.name ?? null,
      period: record.period,
      kind: KIND_FROM_DB[record.kind] ?? 'Monthly',
      total: Number(record.total),
      paid: Number(record.paid),
      discount: Number(record.discount),
      balance: evaluation.balance,
      lateFine: evaluation.applicableFine,
      status: evaluation.status,
      studentStatus: evaluation.status,
      dueDate: record.dueDate,
    };
  }

  private groupedRows(records: StudentFeeWithRelations[]): FeeRowDto[] {
    const groups = new Map<string, StudentFeeWithRelations[]>();
    for (const record of records) {
      const group = groups.get(record.studentId);
      if (group) group.push(record);
      else groups.set(record.studentId, [record]);
    }
    return [...groups.values()].map((group) => this.toGroupedRow(group));
  }

  private toGroupedRow(records: StudentFeeWithRelations[]): FeeRowDto {
    const rows = records.map((record) => this.toRow(record));
    const base = rows[0];
    if (rows.length === 1) return base;

    const total = round2(rows.reduce((sum, row) => sum + row.total, 0));
    const paid = round2(rows.reduce((sum, row) => sum + row.paid, 0));
    const discount = round2(rows.reduce((sum, row) => sum + row.discount, 0));
    const balance = round2(rows.reduce((sum, row) => sum + row.balance, 0));
    const lateFine = round2(rows.reduce((sum, row) => sum + row.lateFine, 0));
    const dueDate = rows.reduce(
      (earliest, row) => (row.dueDate < earliest ? row.dueDate : earliest),
      base.dueDate,
    );
    const kinds = [...new Set(rows.map((row) => row.kind))];
    const status: FeeStatusValue =
      balance <= 0.009
        ? 'Paid'
        : paid > 0 || discount > 0
          ? 'Partial'
          : rows.some((row) => row.status === 'Overdue')
            ? 'Overdue'
            : 'Pending';

    return {
      ...base,
      kind: kinds.join(' + '),
      total,
      paid,
      discount,
      balance,
      lateFine,
      status,
      studentStatus: status,
      dueDate,
      feeIds: records.map((record) => record.id),
    };
  }

  private async attachOverallStatus(
    rows: FeeRowDto[],
    schoolId: string,
  ): Promise<void> {
    if (!rows.length) return;

    const studentIds = [...new Set(rows.map((row) => row.studentId))];
    const students = await this.ensureStatusMonths(schoolId, studentIds);
    const admissionById = new Map(
      students.map((student) => [
        student.id,
        student.admissionDate ? this.periodOf(student.admissionDate) : null,
      ]),
    );

    const records = await this.prisma.studentFee.findMany({
      where: {
        schoolId,
        studentId: { in: studentIds },
        period: { lte: this.currentPeriod() },
      },
      select: {
        studentId: true,
        period: true,
        total: true,
        paid: true,
        discount: true,
        dueDate: true,
        feeStructure: { select: { lateFine: true, gracePeriod: true } },
      },
    });

    const byStudent = new Map<string, FeeEvaluationInput[]>();
    for (const record of records) {
      const admissionPeriod = admissionById.get(record.studentId) ?? null;
      if (admissionPeriod && record.period < admissionPeriod) continue;

      const group = byStudent.get(record.studentId);
      if (group) group.push(record);
      else byStudent.set(record.studentId, [record]);
    }

    for (const row of rows) {
      row.studentStatus = this.overallStatus(
        byStudent.get(row.studentId) ?? [],
      );
    }
  }

  private overallStatus(records: FeeEvaluationInput[]): FeeStatusValue {
    if (!records.length) return 'Paid';

    let total = 0;
    let paid = 0;
    let discount = 0;
    let anyOverdue = false;
    for (const record of records) {
      const evaluation = this.evaluateFee(record);
      total += Number(record.total);
      paid += Number(record.paid);
      discount += Number(record.discount);
      if (evaluation.status === 'Overdue') anyOverdue = true;
    }

    const balance = round2(total - paid - discount);
    if (balance <= 0.009) return 'Paid';
    if (paid > 0.009 || discount > 0.009) return 'Partial';
    return anyOverdue ? 'Overdue' : 'Pending';
  }

  private async ensureStatusMonths(schoolId: string, studentIds: string[]) {
    const students = await this.prisma.student.findMany({
      where: { id: { in: studentIds }, schoolId },
      select: { id: true, classId: true, admissionDate: true },
    });
    if (!students.length) return students;

    const structures = await this.prisma.feeStructure.findMany({
      where: {
        schoolId,
        status: 'ACTIVE',
        classId: { in: [...new Set(students.map((student) => student.classId))] },
      },
      include: { feeHeads: true },
    });
    if (!structures.length) return students;

    const structureByClass = new Map(
      structures.map((structure) => [structure.classId, structure]),
    );
    const periods = this.recentPeriods(OUTSTANDING_MONTHS);
    const data: Prisma.StudentFeeCreateManyInput[] = [];

    for (const student of students) {
      const structure = structureByClass.get(student.classId);
      if (!structure) continue;

      const admissionPeriod = student.admissionDate
        ? this.periodOf(student.admissionDate)
        : null;
      for (const period of periods) {
        if (admissionPeriod && period < admissionPeriod) continue;
        data.push(
          ...this.feeRowsFor(
            structure,
            student,
            period,
            this.headAmounts(structure.feeHeads, Number(period.slice(5, 7))),
          ),
        );
      }
    }

    if (data.length) {
      await this.createManyChunked(data);
    }

    return students;
  }

  private async ensureSchoolMonths(schoolId: string, months: number) {
    const structures = await this.prisma.feeStructure.findMany({
      where: { schoolId, status: 'ACTIVE' },
      include: { feeHeads: true },
    });
    if (!structures.length) return;

    const periods = this.recentPeriods(months);
    const data: Prisma.StudentFeeCreateManyInput[] = [];

    for (const structure of structures) {
      const students = await this.prisma.student.findMany({
        where: { schoolId, classId: structure.classId, status: 'ACTIVE' },
        select: { id: true, admissionDate: true },
      });

      for (const student of students) {
        const admissionPeriod = student.admissionDate
          ? this.periodOf(student.admissionDate)
          : null;
        for (const period of periods) {
          if (admissionPeriod && period < admissionPeriod) continue;
          data.push(
            ...this.feeRowsFor(
              structure,
              student,
              period,
              this.headAmounts(structure.feeHeads, Number(period.slice(5, 7))),
            ),
          );
        }
      }
    }

    await this.createManyChunked(data);
  }

  private async createManyChunked(data: Prisma.StudentFeeCreateManyInput[]) {
    const chunkSize = 500;
    for (let index = 0; index < data.length; index += chunkSize) {
      await this.prisma.studentFee.createMany({
        data: data.slice(index, index + chunkSize),
        skipDuplicates: true,
      });
    }
  }

  private async notifyFinanceUsers(
    event: NotificationEvent,
    schoolId: string,
    actorId: string | undefined,
    payload: CreateNotificationPayload,
    dedupeKey?: string,
  ): Promise<void> {
    const recipients = (await this.financeRecipients(schoolId)).filter(
      (userId) => userId !== actorId,
    );
    if (!recipients.length) return;

    await this.notificationsService.notify(
      event,
      recipients,
      { ...payload, schoolId },
      { dedupeKey },
    );
  }

  private financeRecipients(schoolId: string) {
    return this.notificationsService.usersWithPermission(
      schoolId,
      FEES_PERMISSIONS.VIEW,
    );
  }

  private money(value: number) {
    return value.toLocaleString('en-PK');
  }

  private karachiDateKey(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private startOfDay(dateKey: string): Date {
    return new Date(`${dateKey}T00:00:00.000Z`);
  }

  private buildSummary(rows: FeeRowDto[]) {
    return {
      totalExpected: round2(rows.reduce((sum, row) => sum + row.total, 0)),
      totalCollected: round2(
        rows.reduce((sum, row) => sum + row.paid + row.discount, 0),
      ),
      totalOutstanding: round2(
        rows.reduce((sum, row) => sum + row.balance, 0),
      ),
      paidCount: rows.filter((row) => row.status === 'Paid').length,
      partialCount: rows.filter((row) => row.status === 'Partial').length,
      pendingCount: rows.filter((row) => row.status === 'Pending').length,
      overdueCount: rows.filter((row) => row.status === 'Overdue').length,
    };
  }

  private async toReceipt(
    payment: PaymentWithRelations,
  ): Promise<FeeReceiptDto> {
    const balance = round2(
      payment.lines.reduce((sum, line) => {
        const fee = line.studentFee;
        return (
          sum +
          Math.max(
            0,
            round2(
              Number(fee.total) - Number(fee.paid) - Number(fee.discount),
            ),
          )
        );
      }, 0),
    );

    const studentFees = await this.prisma.studentFee.findMany({
      where: { studentId: payment.studentId, schoolId: payment.schoolId },
      select: { total: true, paid: true, discount: true, dueDate: true },
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
    });
    const nextDue =
      studentFees.find(
        (fee) =>
          round2(Number(fee.total) - Number(fee.paid) - Number(fee.discount)) >
          0,
      )?.dueDate ?? null;

    return {
      id: payment.id,
      receiptNo: payment.receiptNo,
      paidAt: payment.paidAt,
      method: PAYMENT_METHOD_FROM_DB[payment.method] ?? 'Cash',
      amount: Number(payment.amount),
      discount: Number(payment.discount),
      lateFine: Number(payment.lateFine),
      reference: payment.reference,
      remarks: payment.remarks,
      balance,
      nextDue,
      school: {
        name: payment.school.name,
        address: payment.school.address,
        phone: payment.school.phone,
        logo: payment.school.logo,
        shortCode: payment.school.shortCode,
      },
      student: {
        id: payment.student.id,
        name: `${payment.student.firstName} ${payment.student.lastName}`.trim(),
        roll: payment.student.roll,
        className: payment.student.class.name,
        sectionName: payment.student.classSection?.section.name ?? null,
        guardian: payment.student.guardian,
        phone: payment.student.phone,
      },
      lines: payment.lines.map((line) => {
        const month = Number(line.studentFee.period.slice(5, 7));
        const heads = (
          line.studentFee.feeStructure?.feeHeads ?? []
        )
          .filter((head) =>
            line.studentFee.kind === 'YEARLY'
              ? head.billingType === 'YEARLY' && head.applyMonth === month
              : head.billingType === line.studentFee.kind,
          )
          .sort((first, second) => first.sortOrder - second.sortOrder);
        const principal = round2(
          Number(line.amount) - Number(line.lateFine),
        );
        const basis = round2(
          heads.reduce((sum, head) => sum + Number(head.amount), 0),
        );
        let allocated = 0;
        const headShares = heads.map((head, index) => {
          const isLast = index === heads.length - 1;
          const share = isLast
            ? round2(principal - allocated)
            : basis > 0
              ? round2((principal * Number(head.amount)) / basis)
              : 0;
          allocated = round2(allocated + share);
          return { name: head.name, amount: Math.max(0, share) };
        });
        return {
          period: line.studentFee.period,
          kind: KIND_FROM_DB[line.studentFee.kind] ?? 'Monthly',
          description: heads.length
            ? heads.map((head) => head.name).join(' + ')
            : 'Fee payment',
          total: Number(line.studentFee.total),
          amount: Number(line.amount),
          discount: Number(line.discount),
          lateFine: Number(line.lateFine),
          heads: headShares,
        };
      }),
    };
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
}

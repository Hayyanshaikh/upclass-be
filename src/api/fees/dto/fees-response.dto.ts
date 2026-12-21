import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FEE_HEAD_BILLING_TYPES } from './fee-structure.dto.ts';
import { FEE_PAYMENT_METHODS, FEE_STATUSES } from './fees.dto.ts';

export class FeeRowDto {
  @ApiProperty()
  id: string;

  @ApiProperty({
    type: [String],
    description:
      'Student fee record IDs grouped into this row (one per fee type).',
  })
  feeIds: string[];

  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiProperty()
  roll: string;

  @ApiProperty()
  classId: string;

  @ApiProperty({ example: 'Class 8' })
  className: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  sectionName: string | null;

  @ApiProperty({ example: '2026-12' })
  period: string;

  @ApiProperty({ enum: FEE_HEAD_BILLING_TYPES })
  kind: string;

  @ApiProperty()
  total: number;

  @ApiProperty()
  paid: number;

  @ApiProperty()
  discount: number;

  @ApiProperty()
  balance: number;

  @ApiProperty({ description: 'Late fine currently applicable for this month' })
  lateFine: number;

  @ApiProperty({ enum: FEE_STATUSES })
  status: string;

  @ApiProperty({
    enum: FEE_STATUSES,
    description:
      "Student's overall fee status for all billed months (Paid = every fee cleared).",
  })
  studentStatus: string;

  @ApiProperty({ type: String, format: 'date-time' })
  dueDate: Date;
}

export class FeesSummaryDto {
  @ApiProperty()
  totalExpected: number;

  @ApiProperty()
  totalCollected: number;

  @ApiProperty()
  totalOutstanding: number;

  @ApiProperty()
  paidCount: number;

  @ApiProperty()
  partialCount: number;

  @ApiProperty()
  pendingCount: number;

  @ApiProperty()
  overdueCount: number;
}

export class FeesListResponseDto {
  @ApiProperty({ type: [FeeRowDto] })
  data: FeeRowDto[];

  @ApiProperty()
  total: number;

  @ApiProperty({ type: FeesSummaryDto })
  summary: FeesSummaryDto;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

export class OutstandingFeeRowDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: '2026-12' })
  period: string;

  @ApiProperty({ enum: FEE_HEAD_BILLING_TYPES })
  kind: string;

  @ApiProperty({
    type: [String],
    description: 'Fee head names billed in this row.',
  })
  heads: string[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  paid: number;

  @ApiProperty()
  discount: number;

  @ApiProperty()
  balance: number;

  @ApiProperty()
  lateFine: number;

  @ApiProperty({ enum: FEE_STATUSES })
  status: string;

  @ApiProperty({ type: String, format: 'date-time' })
  dueDate: Date;
}

export class OutstandingStudentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  roll: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  sectionName: string | null;

  @ApiProperty()
  guardian: string;

  @ApiProperty()
  phone: string;
}

export class OutstandingFeesResponseDto {
  @ApiProperty({ type: OutstandingStudentDto })
  student: OutstandingStudentDto;

  @ApiProperty({ type: [OutstandingFeeRowDto] })
  data: OutstandingFeeRowDto[];

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

export class FeePaymentSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'FR-0001' })
  receiptNo: string;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  discount: number;

  @ApiProperty()
  lateFine: number;

  @ApiProperty({ enum: FEE_PAYMENT_METHODS })
  method: string;

  @ApiProperty({ type: String, format: 'date-time' })
  paidAt: Date;

  @ApiPropertyOptional({ type: String, nullable: true })
  reference: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  remarks: string | null;
}

export class FeeDetailDto extends FeeRowDto {
  @ApiProperty({ type: [FeePaymentSummaryDto] })
  payments: FeePaymentSummaryDto[];
}

export class FeeDetailResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: FeeDetailDto })
  data: FeeDetailDto;
}

export class ReceiptLineHeadDto {
  @ApiProperty({ example: 'Tuition Fee' })
  name: string;

  @ApiProperty()
  amount: number;
}

export class ReceiptLineDto {
  @ApiProperty({ example: '2026-12' })
  period: string;

  @ApiProperty({ enum: FEE_HEAD_BILLING_TYPES })
  kind: string;

  @ApiProperty({ example: 'Fee payment' })
  description: string;

  @ApiProperty()
  total: number;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  discount: number;

  @ApiProperty()
  lateFine: number;

  @ApiProperty({
    type: [ReceiptLineHeadDto],
    description: 'Per-head split of the line amount (late fine excluded)',
  })
  heads: ReceiptLineHeadDto[];
}

export class ReceiptSchoolDto {
  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  address: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  phone: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  logo: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  shortCode: string | null;
}

export class ReceiptStudentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  roll: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  sectionName: string | null;

  @ApiProperty()
  guardian: string;

  @ApiProperty()
  phone: string;
}

export class FeeReceiptDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'FR-0001' })
  receiptNo: string;

  @ApiProperty({ type: String, format: 'date-time' })
  paidAt: Date;

  @ApiProperty({ enum: FEE_PAYMENT_METHODS })
  method: string;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  discount: number;

  @ApiProperty()
  lateFine: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  reference: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  remarks: string | null;

  @ApiProperty({
    description:
      'Remaining balance on the billed months covered by this receipt',
  })
  balance: number;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Earliest unpaid due date of the student, if any',
  })
  nextDue: Date | null;

  @ApiProperty({ type: ReceiptSchoolDto })
  school: ReceiptSchoolDto;

  @ApiProperty({ type: ReceiptStudentDto })
  student: ReceiptStudentDto;

  @ApiProperty({ type: [ReceiptLineDto] })
  lines: ReceiptLineDto[];
}

export class FeeReceiptResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: FeeReceiptDto })
  data: FeeReceiptDto;
}

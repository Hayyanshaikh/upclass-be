import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

export const FEE_STATUSES = ['Paid', 'Partial', 'Pending', 'Overdue'] as const;
export type FeeStatusValue = (typeof FEE_STATUSES)[number];

export const FEE_PAYMENT_METHODS = [
  'Cash',
  'Bank transfer',
  'Card',
  'Cheque',
  'Online',
] as const;
export type FeePaymentMethodValue = (typeof FEE_PAYMENT_METHODS)[number];

const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export class FindFeesQueryDto {
  @ApiPropertyOptional({
    example: '2026-12',
    description: 'Billing month (YYYY-MM). Defaults to the current month.',
  })
  @IsOptional()
  @IsString()
  @Matches(PERIOD_PATTERN, {
    message: 'Period must use format YYYY-MM.',
  })
  period?: string;

  @ApiPropertyOptional({ description: 'Filter by class ID' })
  @IsOptional()
  @IsString()
  classId?: string;

  @ApiPropertyOptional({ enum: FEE_STATUSES })
  @IsOptional()
  @IsIn(FEE_STATUSES)
  status?: FeeStatusValue;

  @ApiPropertyOptional({ description: 'Student name or roll number' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class FindGroupedFeeDto {
  @ApiProperty({ description: 'Student ID' })
  @IsString()
  @IsNotEmpty()
  studentId!: string;

  @ApiProperty({
    example: '2026-12',
    description: 'Billing month (YYYY-MM)',
  })
  @IsString()
  @Matches(PERIOD_PATTERN, { message: 'Period must use format YYYY-MM.' })
  period!: string;
}

export class CollectFeeDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  studentId!: string;

  @ApiProperty({
    type: [String],
    description: 'Student fee record IDs (one per month) being paid',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  studentFeeIds!: string[];

  @ApiProperty({ enum: FEE_PAYMENT_METHODS })
  @IsIn(FEE_PAYMENT_METHODS)
  method!: FeePaymentMethodValue;

  @ApiProperty({ example: 1000, minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiPropertyOptional({ example: 'TXN-1234' })
  @IsOptional()
  @IsString()
  reference?: string;

  @ApiPropertyOptional({
    example: '2026-12-13',
    description: 'Payment date (YYYY-MM-DD). Defaults to today.',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Payment date must use format YYYY-MM-DD.',
  })
  paidAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  remarks?: string;
}

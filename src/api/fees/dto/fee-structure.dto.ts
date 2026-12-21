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
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const FEE_HEAD_BILLING_TYPES = [
  'Monthly',
  'Yearly',
  'One-time',
] as const;
export type FeeHeadBillingTypeValue =
  (typeof FEE_HEAD_BILLING_TYPES)[number];

export const FEE_STRUCTURE_STATUSES = ['Active', 'Inactive'] as const;
export type FeeStructureStatusValue = (typeof FEE_STRUCTURE_STATUSES)[number];

export class FeeHeadInputDto {
  @ApiProperty({ example: 'Tuition fee' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 8500, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount!: number;

  @ApiPropertyOptional({
    enum: FEE_HEAD_BILLING_TYPES,
    default: 'Monthly',
    description:
      'Monthly bills every month, Yearly bills once per year in applyMonth, One-time bills only in the admission month.',
  })
  @IsOptional()
  @IsIn(FEE_HEAD_BILLING_TYPES)
  billingType?: FeeHeadBillingTypeValue;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 12,
    description: 'Billing month for Yearly heads.',
  })
  @ValidateIf((head: FeeHeadInputDto) => head.billingType === 'Yearly')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  applyMonth?: number;
}

export class CreateFeeStructureDto {
  @ApiProperty({ description: 'Class ID' })
  @IsString()
  @IsNotEmpty()
  classId!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 31, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  lateFine?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 100, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  siblingDiscount?: number;

  @ApiPropertyOptional({ enum: [0, 3, 5, 7], default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 3, 5, 7])
  gracePeriod?: number;

  @ApiPropertyOptional({ enum: FEE_STRUCTURE_STATUSES, default: 'Active' })
  @IsOptional()
  @IsIn(FEE_STRUCTURE_STATUSES)
  status?: FeeStructureStatusValue;

  @ApiProperty({ type: [FeeHeadInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => FeeHeadInputDto)
  feeHeads!: FeeHeadInputDto[];
}

export class UpdateFeeStructureDto {
  @ApiPropertyOptional({ description: 'Class ID' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  classId?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 31 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  lateFine?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  siblingDiscount?: number;

  @ApiPropertyOptional({ enum: [0, 3, 5, 7] })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 3, 5, 7])
  gracePeriod?: number;

  @ApiPropertyOptional({ enum: FEE_STRUCTURE_STATUSES })
  @IsOptional()
  @IsIn(FEE_STRUCTURE_STATUSES)
  status?: FeeStructureStatusValue;

  @ApiPropertyOptional({ type: [FeeHeadInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => FeeHeadInputDto)
  feeHeads?: FeeHeadInputDto[];
}

export class FindFeeStructuresQueryDto {
  @ApiPropertyOptional({ description: 'Search by class name' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Academic year, e.g. 2026-27' })
  @IsOptional()
  @IsString()
  academicYear?: string;

  @ApiPropertyOptional({ enum: FEE_STRUCTURE_STATUSES })
  @IsOptional()
  @IsIn(FEE_STRUCTURE_STATUSES)
  status?: FeeStructureStatusValue;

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

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  FEE_HEAD_BILLING_TYPES,
  FEE_STRUCTURE_STATUSES,
} from './fee-structure.dto.ts';

export class FeeHeadDto {
  @ApiProperty()
  name: string;

  @ApiProperty()
  amount: number;

  @ApiProperty({ enum: FEE_HEAD_BILLING_TYPES })
  billingType: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Billing month for Yearly heads.',
  })
  applyMonth: number | null;
}

export class FeeStructureDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  classId: string;

  @ApiProperty({ example: 'Class 8-A' })
  className: string;

  @ApiProperty({ example: '2026-27' })
  academicYear: string;

  @ApiProperty({ example: 10 })
  dueDay: number;

  @ApiProperty({ example: 500 })
  lateFine: number;

  @ApiProperty({ example: 10 })
  siblingDiscount: number;

  @ApiProperty({ example: 3 })
  gracePeriod: number;

  @ApiProperty({ enum: FEE_STRUCTURE_STATUSES })
  status: string;

  @ApiProperty({ type: [FeeHeadDto] })
  feeHeads: FeeHeadDto[];

  @ApiProperty({ example: 12500 })
  monthlyTotal: number;

  @ApiProperty({ example: 3000 })
  yearlyTotal: number;

  @ApiProperty({ example: 5000 })
  oneTimeTotal: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class FeeStructureSingleResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: FeeStructureDto })
  data: FeeStructureDto;
}

export class FeeStructuresListResponseDto {
  @ApiProperty({ type: [FeeStructureDto] })
  data: FeeStructureDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

export class FeeStructureLookupItemDto {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiProperty({ example: '2026-27' })
  academicYear: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  structureId: string | null;

  @ApiProperty({ example: 12500 })
  monthlyTotal: number;
}

export class FeeStructureLookupResponseDto {
  @ApiProperty({ type: [FeeStructureLookupItemDto] })
  data: FeeStructureLookupItemDto[];

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

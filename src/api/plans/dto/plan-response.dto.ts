import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BillingCycle } from '../../../generated/prisma/client.ts';

export class PlanModuleDto {
  @ApiProperty({ example: 'fees' })
  key!: string;

  @ApiProperty({ example: 'Fees' })
  name!: string;

  @ApiProperty({ example: 'Finance' })
  group!: string;
}

export class PlanDataDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: 'fee_management_only' })
  slug!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ example: 5000 })
  price!: number;

  @ApiProperty({ enum: BillingCycle })
  billingCycle!: BillingCycle;

  @ApiProperty()
  trialDays!: number;

  @ApiPropertyOptional({ type: Date, nullable: true })
  customStartDate?: Date | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  customEndDate?: Date | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  isPublic!: boolean;

  @ApiProperty()
  sortOrder!: number;

  @ApiProperty({ type: [String], example: ['fees', 'fee_structure'] })
  moduleKeys!: string[];

  @ApiProperty({ type: [PlanModuleDto] })
  modules!: PlanModuleDto[];

  @ApiProperty()
  schoolsCount!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class PlanResponseDto {
  @ApiProperty({ type: PlanDataDto })
  data!: PlanDataDto;

  @ApiProperty()
  message!: string;

  @ApiProperty()
  statusCode!: number;
}

export class PlansResponseDto {
  @ApiProperty({ type: [PlanDataDto] })
  data!: PlanDataDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  message!: string;

  @ApiProperty()
  statusCode!: number;

  @ApiPropertyOptional()
  warning?: string;
}
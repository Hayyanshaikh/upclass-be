import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BillingCycle } from '../../../generated/prisma/client.ts';

export class PlanLookupItemDto {
  @ApiProperty({ description: 'Record ID' })
  id: string;

  @ApiProperty({ description: 'Record name' })
  name: string;

  @ApiPropertyOptional({ description: 'Record code' })
  code?: string;

  @ApiPropertyOptional({ description: 'Record status' })
  status?: string;

  @ApiProperty({ enum: BillingCycle })
  billingCycle: BillingCycle;

  @ApiProperty({ example: 5000 })
  price: number;

  @ApiProperty({ description: 'Trial days for trial subscriptions' })
  trialDays: number;

  @ApiPropertyOptional()
  customDays?: number;

  @ApiPropertyOptional({ type: Date, nullable: true })
  customStartDate?: Date | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  customEndDate?: Date | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiProperty({ type: [String], example: ['fees', 'fee_structure'] })
  moduleKeys: string[];
}

export class PlanLookupResponseDto {
  @ApiProperty({ type: [PlanLookupItemDto] })
  data: PlanLookupItemDto[];

  @ApiProperty({ description: 'Total records' })
  total: number;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}
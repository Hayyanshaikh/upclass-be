import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BillingCycle } from '../../../generated/prisma/client.ts';

export const SUBSCRIPTION_STATUSES = [
  'TRIAL',
  'ACTIVE',
  'GRACE',
  'EXPIRED',
] as const;

export const SUBSCRIPTION_REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
] as const;

export class SubscriptionSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  planId!: string;

  @ApiProperty()
  planName!: string;

  @ApiProperty({ example: 5000 })
  price!: number;

  @ApiProperty({ enum: BillingCycle })
  billingCycle!: BillingCycle;

  @ApiProperty({ enum: SUBSCRIPTION_STATUSES })
  status!: string;

  @ApiProperty()
  startDate!: Date;

  @ApiProperty()
  endDate!: Date;

  @ApiProperty({ type: Date, nullable: true })
  trialEndsAt!: Date | null;

  @ApiProperty()
  graceEndsAt!: Date;

  @ApiProperty({ type: [String] })
  modules!: string[];
}

export class MyPlanDataDto {
  @ApiProperty()
  schoolId!: string;

  @ApiProperty({ type: SubscriptionSummaryDto, nullable: true })
  subscription!: SubscriptionSummaryDto | null;
}

export class MyPlanResponseDto {
  @ApiProperty({ type: MyPlanDataDto })
  data!: MyPlanDataDto;

  @ApiProperty()
  message!: string;

  @ApiProperty()
  statusCode!: number;
}

export class SubscriptionRequestDataDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  schoolName!: string;

  @ApiProperty()
  planId!: string;

  @ApiProperty()
  planName!: string;

  @ApiProperty({ enum: SUBSCRIPTION_REQUEST_STATUSES })
  status!: string;

  @ApiProperty({ enum: ['TRIAL', 'ACTIVE'] })
  startAs!: string;

  @ApiProperty({ type: String, nullable: true })
  requestedById!: string | null;

  @ApiProperty({ type: String, nullable: true })
  requestedByName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reviewedById!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reviewedByName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reviewNote!: string | null;

  @ApiProperty({ type: Date, nullable: true })
  reviewedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;
}

export class SubscriptionRequestResponseDto {
  @ApiProperty({ type: SubscriptionRequestDataDto })
  data!: SubscriptionRequestDataDto;

  @ApiProperty()
  message!: string;

  @ApiProperty()
  statusCode!: number;
}

export class SubscriptionRequestsResponseDto {
  @ApiProperty({ type: [SubscriptionRequestDataDto] })
  data!: SubscriptionRequestDataDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  message!: string;

  @ApiProperty()
  statusCode!: number;

  @ApiPropertyOptional()
  warning?: string;
}

export class SubscriptionHistoryItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  planId!: string;

  @ApiProperty()
  planName!: string;

  @ApiProperty({ enum: SUBSCRIPTION_STATUSES })
  status!: string;

  @ApiProperty()
  startDate!: Date;

  @ApiProperty()
  endDate!: Date;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: Date, nullable: true })
  cancelledAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;
}

export class SubscriptionHistoryResponseDto {
  @ApiProperty({ type: [SubscriptionHistoryItemDto] })
  data!: SubscriptionHistoryItemDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  message!: string;

  @ApiProperty()
  statusCode!: number;
}
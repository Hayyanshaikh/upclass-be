import { ApiProperty } from '@nestjs/swagger';

export class PlatformDashboardStatsDto {
  @ApiProperty()
  totalSchools: number;

  @ApiProperty()
  activeSchools: number;

  @ApiProperty()
  totalUsers: number;

  @ApiProperty()
  totalPlans: number;

  @ApiProperty()
  pendingRequests: number;

  @ApiProperty()
  expiredSubscriptions: number;
}

export class PlatformSubscriptionOverviewDto {
  @ApiProperty()
  active: number;

  @ApiProperty()
  pending: number;

  @ApiProperty()
  expired: number;

  @ApiProperty()
  rejected: number;

  @ApiProperty()
  expiringSoon: number;
}

export class PlatformGrowthPointDto {
  @ApiProperty()
  label: string;

  @ApiProperty()
  registrations: number;

  @ApiProperty()
  totalSchools: number;
}

export class PlatformExpiryAlertDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  schoolName: string;

  @ApiProperty()
  planName: string;

  @ApiProperty({ description: 'ISO date' })
  endDate: string;

  @ApiProperty({ description: 'Negative values mean already expired' })
  daysRemaining: number;
}

export class PlatformExpiryAlertsDto {
  @ApiProperty()
  in7Days: number;

  @ApiProperty()
  in15Days: number;

  @ApiProperty()
  expired: number;

  @ApiProperty({ type: [PlatformExpiryAlertDto] })
  items: PlatformExpiryAlertDto[];
}

export const PLATFORM_ACTIVITY_TYPES = [
  'request',
  'approval',
  'plan',
  'user',
] as const;

export type PlatformActivityType = (typeof PLATFORM_ACTIVITY_TYPES)[number];

export class PlatformActivityDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: PLATFORM_ACTIVITY_TYPES })
  type: PlatformActivityType;

  @ApiProperty()
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ description: 'ISO timestamp' })
  date: string;
}

export class PlatformDashboardDataDto {
  @ApiProperty({ type: PlatformDashboardStatsDto })
  stats: PlatformDashboardStatsDto;

  @ApiProperty({ type: PlatformSubscriptionOverviewDto })
  subscriptionOverview: PlatformSubscriptionOverviewDto;

  @ApiProperty({ type: [PlatformGrowthPointDto] })
  growth: PlatformGrowthPointDto[];

  @ApiProperty({ type: PlatformExpiryAlertsDto })
  expiryAlerts: PlatformExpiryAlertsDto;

  @ApiProperty({ type: [PlatformActivityDto] })
  recentActivities: PlatformActivityDto[];
}

export class PlatformDashboardResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: PlatformDashboardDataDto })
  data: PlatformDashboardDataDto;
}

import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export const PLATFORM_DASHBOARD_RANGES = [
  'today',
  'week',
  'month',
  'year',
] as const;

export type PlatformDashboardRange =
  (typeof PLATFORM_DASHBOARD_RANGES)[number];

export class FindPlatformDashboardQueryDto {
  @ApiPropertyOptional({
    enum: PLATFORM_DASHBOARD_RANGES,
    default: 'month',
    description: 'Period used for the platform growth chart.',
  })
  @IsOptional()
  @IsIn(PLATFORM_DASHBOARD_RANGES)
  range?: PlatformDashboardRange;
}

import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export const DASHBOARD_RANGES = ['today', 'week', 'month'] as const;

export type DashboardRange = (typeof DASHBOARD_RANGES)[number];

export class FindDashboardOverviewQueryDto {
  @ApiPropertyOptional({
    enum: DASHBOARD_RANGES,
    default: 'week',
    description: 'Attendance period to summarise.',
  })
  @IsOptional()
  @IsIn(DASHBOARD_RANGES)
  range?: DashboardRange;
}

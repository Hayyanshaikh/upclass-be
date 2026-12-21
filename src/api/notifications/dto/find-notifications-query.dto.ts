import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';

export const NOTIFICATION_FILTERS = ['ALL', 'UNREAD'] as const;

export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

export class FindNotificationsQueryDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    description: 'Maximum number of notifications to return',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({
    type: Number,
    minimum: 0,
    default: 0,
    description: 'Number of notifications to skip',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  @ApiPropertyOptional({
    enum: NOTIFICATION_FILTERS,
    default: 'ALL',
    description: 'Show all notifications or only unread ones',
  })
  @IsOptional()
  @IsIn(NOTIFICATION_FILTERS)
  status?: NotificationFilter;
}

import {
  Controller,
  ForbiddenException,
  Get,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { DashboardService } from './dashboard.service.ts';
import { FindDashboardOverviewQueryDto } from './dto/dashboard-overview-query.dto.ts';
import { DashboardOverviewResponseDto } from './dto/dashboard-overview-response.dto.ts';
import { FindPlatformDashboardQueryDto } from './dto/platform-dashboard-query.dto.ts';
import { PlatformDashboardResponseDto } from './dto/platform-dashboard-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get aggregated dashboard overview for a school' })
  @ApiOkResponse({
    description: 'Dashboard overview retrieved successfully',
    type: DashboardOverviewResponseDto,
  })
  overview(
    @Query() query: FindDashboardOverviewQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<DashboardOverviewResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.dashboardService.overview(query, schoolId, req.user?.role);
  }

  @Permissions('dashboard.view')
  @Get('platform')
  @ApiOperation({ summary: 'Get aggregated overview for the platform' })
  @ApiOkResponse({
    description: 'Platform dashboard retrieved successfully',
    type: PlatformDashboardResponseDto,
  })
  platform(
    @Query() query: FindPlatformDashboardQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlatformDashboardResponseDto> {
    if (req.user.schoolId) {
      throw new ForbiddenException('Super Admin access is required.');
    }

    return this.dashboardService.platformOverview(query);
  }
}

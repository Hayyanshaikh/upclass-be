import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { WorkManagementService } from './work-management.service.ts';
import {
  CreateWorkEntryDto,
  FindWorkEntriesQueryDto,
  UpdateWorkEntryDto,
} from './dto/work-management.dto.ts';
import {
  WorkEntriesResponseDto,
  WorkEntryDeleteResponseDto,
  WorkEntryFindOneResponseDto,
  WorkSubjectOptionsResponseDto,
} from './dto/work-management-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import { WORK_MANAGEMENT_PERMISSIONS } from './entities/work-management.permission.ts';

@ApiTags('Work Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('work-management')
export class WorkManagementController {
  constructor(
    private readonly workManagementService: WorkManagementService,
  ) {}

  @Permissions(WORK_MANAGEMENT_PERMISSIONS.CREATE)
  @Post()
  @ApiOperation({ summary: 'Create a class work, homework or daily diary entry' })
  @ApiCreatedResponse({ type: WorkEntryFindOneResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(
    @Body() dto: CreateWorkEntryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<WorkEntryFindOneResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.workManagementService.create(
      dto,
      req.user.id,
      req.user.role,
      schoolId,
    );
  }

  @Permissions(WORK_MANAGEMENT_PERMISSIONS.VIEW)
  @Get()
  @ApiOperation({ summary: 'List work entries for the school' })
  @ApiOkResponse({ type: WorkEntriesResponseDto })
  findAll(
    @Query() query: FindWorkEntriesQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<WorkEntriesResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.workManagementService.findAll(
      query,
      req.user.id,
      req.user.role,
      schoolId,
    );
  }

  @Permissions(WORK_MANAGEMENT_PERMISSIONS.VIEW)
  @Get('subject-options')
  @ApiOperation({ summary: 'Get subjects with details for work entry forms' })
  @ApiOkResponse({ type: WorkSubjectOptionsResponseDto })
  subjectOptions(
    @Req() req: AuthenticatedRequest,
  ): Promise<WorkSubjectOptionsResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.workManagementService.subjectOptions(schoolId);
  }

  @Permissions(WORK_MANAGEMENT_PERMISSIONS.VIEW)
  @Get(':id')
  @ApiOperation({ summary: 'Get a work entry by ID' })
  @ApiOkResponse({ type: WorkEntryFindOneResponseDto })
  @ApiResponse({ status: 404, description: 'Work entry not found' })
  findOne(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<WorkEntryFindOneResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.workManagementService.findOne(
      id,
      req.user.id,
      req.user.role,
      schoolId,
    );
  }

  @Permissions(WORK_MANAGEMENT_PERMISSIONS.EDIT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a work entry' })
  @ApiOkResponse({ type: WorkEntryFindOneResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Work entry not found' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateWorkEntryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<WorkEntryFindOneResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.workManagementService.update(
      id,
      dto,
      req.user.id,
      req.user.role,
      schoolId,
    );
  }

  @Permissions(WORK_MANAGEMENT_PERMISSIONS.DELETE)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a work entry' })
  @ApiOkResponse({ type: WorkEntryDeleteResponseDto })
  @ApiResponse({ status: 404, description: 'Work entry not found' })
  remove(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<WorkEntryDeleteResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.workManagementService.remove(
      id,
      req.user.id,
      req.user.role,
      schoolId,
    );
  }
}

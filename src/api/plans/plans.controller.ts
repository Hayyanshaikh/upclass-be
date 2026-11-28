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

import { PlansService } from './plans.service.ts';
import { CreatePlanDto } from './dto/create-plan.dto.ts';
import { UpdatePlanDto } from './dto/update-plan.dto.ts';
import { FindPlansQueryDto } from './dto/find-plans-query.dto.ts';
import {
  PlanResponseDto,
  PlansResponseDto,
} from './dto/plan-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import { PLAN_PERMISSIONS } from './entities/plan.permission.ts';
import { PlanLookupResponseDto } from './dto/plan-lookup-response.dto.ts';
import { ModuleCatalogResponseDto } from './dto/module-catalog.dto.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';

@ApiTags('Plans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('plans')
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Permissions(PLAN_PERMISSIONS.CREATE)
  @Post()
  @ApiOperation({ summary: 'Create a subscription plan' })
  @ApiCreatedResponse({
    description: 'Plan created successfully',
    type: PlanResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'Plan name already exists' })
  create(@Body() dto: CreatePlanDto): Promise<PlanResponseDto> {
    return this.plansService.create(dto);
  }

  @Permissions(PLAN_PERMISSIONS.VIEW)
  @Get()
  @ApiOperation({ summary: 'Get all subscription plans' })
  @ApiOkResponse({
    description: 'Plans retrieved successfully',
    type: PlansResponseDto,
  })
  findAll(@Query() query: FindPlansQueryDto): Promise<PlansResponseDto> {
    return this.plansService.findAll(query);
  }

  @Permissions(PLAN_PERMISSIONS.LOOKUP)
  @Get('lookup')
  @ApiOperation({ summary: 'Get plans for dropdown' })
  @ApiOkResponse({ type: PlanLookupResponseDto })
  lookup(@Req() req: AuthenticatedRequest): Promise<PlanLookupResponseDto> {
    return this.plansService.lookup(Boolean(req.user.schoolId));
  }

  @Permissions(PLAN_PERMISSIONS.LOOKUP)
  @Get('modules')
  @ApiOperation({ summary: 'Get sellable modules for plan selection' })
  @ApiOkResponse({ type: ModuleCatalogResponseDto })
  moduleCatalog(): Promise<ModuleCatalogResponseDto> {
    return this.plansService.moduleCatalog();
  }

  @Permissions(PLAN_PERMISSIONS.VIEW)
  @Get(':id')
  @ApiOperation({ summary: 'Get a plan by ID' })
  @ApiOkResponse({ type: PlanResponseDto })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  findOne(@Param('id') id: string): Promise<PlanResponseDto> {
    return this.plansService.findOne(id);
  }

  @Permissions(PLAN_PERMISSIONS.EDIT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a plan' })
  @ApiOkResponse({ type: PlanResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  @ApiResponse({ status: 409, description: 'Plan name already exists' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePlanDto,
  ): Promise<PlanResponseDto> {
    return this.plansService.update(id, dto);
  }

  @Permissions(PLAN_PERMISSIONS.DELETE)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a plan' })
  @ApiOkResponse({ type: PlanResponseDto })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  @ApiResponse({ status: 409, description: 'Plan is in use' })
  remove(@Param('id') id: string): Promise<PlanResponseDto> {
    return this.plansService.remove(id);
  }
}
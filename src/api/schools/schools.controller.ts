import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiResponse,
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
} from '@nestjs/swagger';

import { SchoolsService } from './schools.service.ts';
import { SchoolSetupService } from './school-setup.service.ts';
import { CreateSchoolDto } from './dto/create-school.dto.ts';
import { UpdateSchoolDto } from './dto/update-school.dto.ts';
import { FindSchoolsQueryDto } from './dto/find-schools-query.dto.ts';
import {
  SchoolFindOneResponseDto,
  SchoolsResponseDto,
} from './dto/schools-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import { SCHOOL_PERMISSIONS } from './entities/school.permission.ts';
import { IsIn, IsOptional, IsString, IsArray } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ApplyBlueprintDto {
  @ApiPropertyOptional({ description: 'Blueprint key, e.g. "default"' })
  @IsOptional()
  @IsString()
  blueprint?: string;

  @ApiPropertyOptional({ type: [String], description: 'Class names to create' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  classes?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Section names' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sections?: string[];

  @ApiPropertyOptional({ description: 'Opening time, e.g. "08:00"' })
  @IsOptional()
  @IsString()
  openingTime?: string;

  @ApiPropertyOptional({ description: 'Closing time, e.g. "13:10"' })
  @IsOptional()
  @IsString()
  closingTime?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Working days, e.g. ["MONDAY","TUESDAY"]',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  workingDays?: string[];
}

@ApiTags('Schools')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('schools')
export class SchoolsController {
  constructor(
    private readonly schoolsService: SchoolsService,
    private readonly schoolSetupService: SchoolSetupService,
  ) {}

  @Permissions(SCHOOL_PERMISSIONS.CREATE)
  @Post()
  @ApiOperation({ summary: 'Create a school' })
  @ApiCreatedResponse({
    description: 'School created successfully',
    type: SchoolFindOneResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'School already exists' })
  create(
    @Body() createSchoolDto: CreateSchoolDto,
  ): Promise<SchoolFindOneResponseDto> {
    return this.schoolsService.create(createSchoolDto);
  }

  @Permissions(SCHOOL_PERMISSIONS.VIEW)
  @Get()
  @ApiOperation({ summary: 'Get all schools' })
  @ApiOkResponse({
    description: 'Schools retrieved successfully',
    type: SchoolsResponseDto,
  })
  findAll(@Query() query: FindSchoolsQueryDto): Promise<SchoolsResponseDto> {
    return this.schoolsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a school by ID' })
  @ApiOkResponse({
    description: 'School retrieved successfully',
    type: SchoolFindOneResponseDto,
  })
  @ApiResponse({ status: 404, description: 'School not found' })
  findOne(@Param('id') id: string): Promise<SchoolFindOneResponseDto> {
    return this.schoolsService.findOne(id);
  }

  @Permissions(SCHOOL_PERMISSIONS.EDIT)
  @Post(':id/apply-blueprint')
  @ApiOperation({
    summary: 'Apply a setup blueprint to a school (classes, sections, periods)',
  })
  @ApiOkResponse({
    description: 'Blueprint applied successfully',
    schema: {
      type: 'object',
      properties: {
        classesCreated: { type: 'number' },
        sectionsCreated: { type: 'number' },
        periodsCreated: { type: 'number' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'School or blueprint not found' })
  async applyBlueprint(
    @Param('id') id: string,
    @Body() dto: ApplyBlueprintDto,
  ) {
    const blueprintKey = dto.blueprint ?? 'default';
    const result = await this.schoolSetupService.applyBlueprint(
      id,
      blueprintKey,
      {
        classes: dto.classes,
        sections: dto.sections,
        openingTime: dto.openingTime,
        closingTime: dto.closingTime,
        workingDays: dto.workingDays,
      },
    );

    return {
      statusCode: 200,
      message: 'Blueprint applied successfully.',
      data: result,
    };
  }

  @Get('blueprints')
  @ApiOperation({ summary: 'List available setup blueprints' })
  @ApiOkResponse({
    description: 'Available blueprints',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
  })
  listBlueprints() {
    const blueprints = this.schoolSetupService.getBlueprints();
    return {
      statusCode: 200,
      message: 'Blueprints retrieved successfully.',
      data: blueprints,
    };
  }

  @Permissions(SCHOOL_PERMISSIONS.EDIT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a school' })
  @ApiOkResponse({
    description: 'School updated successfully',
    type: SchoolFindOneResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({ status: 409, description: 'School already exists' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateSchoolDto,
  ): Promise<SchoolFindOneResponseDto> {
    return this.schoolsService.update(id, dto);
  }

  @Permissions(SCHOOL_PERMISSIONS.DELETE)
  @Delete(':id/force')
  @ApiOperation({ summary: 'Force delete a school and all linked records' })
  @ApiOkResponse({
    description: 'School and all linked records deleted successfully',
    type: SchoolFindOneResponseDto,
  })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({ status: 409, description: 'Linked records could not be deleted' })
  forceRemove(@Param('id') id: string): Promise<SchoolFindOneResponseDto> {
    return this.schoolsService.forceRemove(id);
  }

  @Permissions(SCHOOL_PERMISSIONS.DELETE)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a school' })
  @ApiOkResponse({
    description: 'School deleted successfully',
    type: SchoolFindOneResponseDto,
  })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({ status: 409, description: 'School has associated users' })
  remove(@Param('id') id: string): Promise<SchoolFindOneResponseDto> {
    return this.schoolsService.remove(id);
  }
}

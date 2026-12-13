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
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { FeeStructuresService } from './fee-structures.service.ts';
import {
  CreateFeeStructureDto,
  FindFeeStructuresQueryDto,
  UpdateFeeStructureDto,
} from './dto/fee-structure.dto.ts';
import {
  FeeStructureLookupResponseDto,
  FeeStructureSingleResponseDto,
  FeeStructuresListResponseDto,
} from './dto/fee-structure-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import { FEE_STRUCTURE_PERMISSIONS } from './entities/fees.permission.ts';

@ApiTags('Fee Structures')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('fee-structures')
export class FeeStructuresController {
  constructor(
    private readonly feeStructuresService: FeeStructuresService,
  ) {}

  @Permissions(FEE_STRUCTURE_PERMISSIONS.VIEW)
  @Get()
  @ApiOperation({ summary: 'List fee structures' })
  @ApiOkResponse({ type: FeeStructuresListResponseDto })
  findAll(
    @Query() query: FindFeeStructuresQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeStructuresListResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feeStructuresService.findAll(query, schoolId);
  }

  @Get('lookup')
  @ApiOperation({ summary: 'Get fee structures for dropdowns' })
  @ApiOkResponse({ type: FeeStructureLookupResponseDto })
  lookup(
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeStructureLookupResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feeStructuresService.lookup(schoolId);
  }

  @Permissions(FEE_STRUCTURE_PERMISSIONS.VIEW)
  @Get(':id')
  @ApiOperation({ summary: 'Get a fee structure by ID' })
  @ApiOkResponse({ type: FeeStructureSingleResponseDto })
  @ApiResponse({ status: 404, description: 'Fee structure not found' })
  findOne(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeStructureSingleResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feeStructuresService.findOne(id, schoolId);
  }

  @Permissions(FEE_STRUCTURE_PERMISSIONS.CREATE)
  @Post()
  @ApiOperation({ summary: 'Create a fee structure' })
  @ApiCreatedResponse({ type: FeeStructureSingleResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'Fee structure already exists' })
  create(
    @Body() dto: CreateFeeStructureDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeStructureSingleResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feeStructuresService.create(dto, schoolId, req.user?.id);
  }

  @Permissions(FEE_STRUCTURE_PERMISSIONS.EDIT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a fee structure' })
  @ApiOkResponse({ type: FeeStructureSingleResponseDto })
  @ApiResponse({ status: 404, description: 'Fee structure not found' })
  @ApiResponse({ status: 409, description: 'Fee structure already exists' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateFeeStructureDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeStructureSingleResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feeStructuresService.update(id, dto, schoolId, req.user?.id);
  }

  @Permissions(FEE_STRUCTURE_PERMISSIONS.DELETE)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a fee structure' })
  @ApiNoContentResponse({ description: 'Fee structure deleted successfully' })
  @ApiResponse({ status: 404, description: 'Fee structure not found' })
  remove(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feeStructuresService.remove(id, schoolId);
  }
}

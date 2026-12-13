import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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

import { FeesService } from './fees.service.ts';
import {
  CollectFeeDto,
  FindFeesQueryDto,
  FindGroupedFeeDto,
} from './dto/fees.dto.ts';
import {
  FeeDetailResponseDto,
  FeeReceiptResponseDto,
  FeesListResponseDto,
  OutstandingFeesResponseDto,
} from './dto/fees-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import { FEES_PERMISSIONS } from './entities/fees.permission.ts';

@ApiTags('Fees')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('fees')
export class FeesController {
  constructor(private readonly feesService: FeesService) {}

  @Permissions(FEES_PERMISSIONS.VIEW)
  @Get()
  @ApiOperation({ summary: 'List fee records for a billing month' })
  @ApiOkResponse({ type: FeesListResponseDto })
  findAll(
    @Query() query: FindFeesQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeesListResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feesService.findAll(query, schoolId);
  }

  @Permissions(FEES_PERMISSIONS.VIEW)
  @Get('grouped')
  @ApiOperation({
    summary: "Get a student's grouped fee details for a billing month",
  })
  @ApiOkResponse({ type: FeeDetailResponseDto })
  @ApiResponse({ status: 404, description: 'Fee record not found' })
  findGrouped(
    @Query() query: FindGroupedFeeDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeDetailResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feesService.findGrouped(query, schoolId);
  }

  @Permissions(FEES_PERMISSIONS.VIEW)
  @Get('outstanding/:studentId')
  @ApiOperation({ summary: "Get a student's outstanding fee months" })
  @ApiOkResponse({ type: OutstandingFeesResponseDto })
  @ApiResponse({ status: 404, description: 'Student not found' })
  outstanding(
    @Param('studentId') studentId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<OutstandingFeesResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feesService.outstanding(studentId, schoolId);
  }

  @Permissions(FEES_PERMISSIONS.CREATE)
  @Post('payments')
  @ApiOperation({ summary: 'Collect fee payment for one or more months' })
  @ApiCreatedResponse({ type: FeeReceiptResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  collect(
    @Body() dto: CollectFeeDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeReceiptResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feesService.collect(dto, schoolId, req.user?.id);
  }

  @Permissions(FEES_PERMISSIONS.VIEW)
  @Get('payments/:id')
  @ApiOperation({ summary: 'Get a fee receipt by payment ID' })
  @ApiOkResponse({ type: FeeReceiptResponseDto })
  @ApiResponse({ status: 404, description: 'Fee payment not found' })
  receipt(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeReceiptResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feesService.getReceipt(id, schoolId);
  }

  @Permissions(FEES_PERMISSIONS.DELETE)
  @Delete('payments/:id')
  @ApiOperation({ summary: 'Delete a fee payment and reverse its allocation' })
  @ApiNoContentResponse({ description: 'Fee payment deleted successfully' })
  @ApiResponse({ status: 404, description: 'Fee payment not found' })
  removePayment(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feesService.removePayment(id, schoolId, req.user?.id);
  }

  @Permissions(FEES_PERMISSIONS.VIEW)
  @Get(':id')
  @ApiOperation({ summary: 'Get a fee record with its payments' })
  @ApiOkResponse({ type: FeeDetailResponseDto })
  @ApiResponse({ status: 404, description: 'Fee record not found' })
  findOne(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<FeeDetailResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.feesService.findOne(id, schoolId);
  }
}

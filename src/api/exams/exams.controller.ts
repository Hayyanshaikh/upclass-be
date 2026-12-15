import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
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

import { ExamsService } from './exams.service.ts';
import {
  CreateExamDto,
  FindExamMarksQueryDto,
  FindExamResultsQueryDto,
  FindExamsQueryDto,
  FindResultCardsQueryDto,
  PublishExamResultsDto,
  ResultCardQueryDto,
  SaveExamMarksDto,
  UpdateExamDto,
} from './dto/exams.dto.ts';
import {
  ExamFindOneResponseDto,
  ExamMarksResponseDto,
  ExamResultsResponseDto,
  ExamsListResponseDto,
  ResultCardResponseDto,
  ResultCardsResponseDto,
  SaveExamMarksResponseDto,
} from './dto/exams-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import { EXAM_PERMISSIONS } from './entities/exam.permission.ts';
import { LookupResponseDto } from '../../common/dto/lookup-response.dto.ts';

@ApiTags('Exams')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('exams')
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Permissions(EXAM_PERMISSIONS.CREATE)
  @Post()
  @ApiOperation({ summary: 'Create an exam' })
  @ApiCreatedResponse({ type: ExamFindOneResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(
    @Body() dto: CreateExamDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExamFindOneResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.create(dto, schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.VIEW)
  @Get()
  @ApiOperation({ summary: 'List exams' })
  @ApiOkResponse({ type: ExamsListResponseDto })
  findAll(
    @Query() query: FindExamsQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExamsListResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.findAll(query, schoolId);
  }

  @Get('lookup')
  @ApiOperation({ summary: 'Get exams for dropdown' })
  @ApiOkResponse({ type: LookupResponseDto })
  lookup(@Req() req: AuthenticatedRequest): Promise<LookupResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.lookup(schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.VIEW)
  @Get(':id')
  @ApiOperation({ summary: 'Get an exam by ID' })
  @ApiOkResponse({ type: ExamFindOneResponseDto })
  @ApiResponse({ status: 404, description: 'Exam not found' })
  findOne(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExamFindOneResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.findOne(id, schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.VIEW)
  @Get(':id/marks')
  @ApiOperation({ summary: 'Get marks roster for an exam subject and class section' })
  @ApiOkResponse({ type: ExamMarksResponseDto })
  @ApiResponse({ status: 404, description: 'Exam not found' })
  findMarks(
    @Param('id') id: string,
    @Query() query: FindExamMarksQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExamMarksResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.findMarks(id, query, schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.EDIT)
  @Put(':id/marks')
  @ApiOperation({ summary: 'Save or submit marks for an exam subject' })
  @ApiOkResponse({ type: SaveExamMarksResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Exam not found' })
  saveMarks(
    @Param('id') id: string,
    @Body() dto: SaveExamMarksDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<SaveExamMarksResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.saveMarks(id, dto, schoolId, req.user?.role);
  }

  @Permissions(EXAM_PERMISSIONS.VIEW)
  @Get(':id/results')
  @ApiOperation({ summary: 'Get exam results for a class section' })
  @ApiOkResponse({ type: ExamResultsResponseDto })
  @ApiResponse({ status: 404, description: 'Exam not found' })
  results(
    @Param('id') id: string,
    @Query() query: FindExamResultsQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExamResultsResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.results(id, query, schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.VIEW)
  @Get(':id/result-card')
  @ApiOperation({ summary: 'Get a student result card for an exam' })
  @ApiOkResponse({ type: ResultCardResponseDto })
  @ApiResponse({ status: 404, description: 'Exam or student not found' })
  resultCard(
    @Param('id') id: string,
    @Query() query: ResultCardQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ResultCardResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.resultCard(id, query.studentId, schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.VIEW)
  @Get(':id/result-cards')
  @ApiOperation({ summary: 'Get result cards for all students of a class section' })
  @ApiOkResponse({ type: ResultCardsResponseDto })
  @ApiResponse({ status: 404, description: 'Exam not found' })
  resultCards(
    @Param('id') id: string,
    @Query() query: FindResultCardsQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ResultCardsResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.resultCards(id, query.classSectionId, schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.EDIT)
  @Post(':id/publish')
  @ApiOperation({ summary: 'Publish exam results' })
  @ApiOkResponse({ type: ExamFindOneResponseDto })
  @ApiResponse({ status: 404, description: 'Exam not found' })
  publish(
    @Param('id') id: string,
    @Body() dto: PublishExamResultsDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExamFindOneResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.publish(id, dto, schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.EDIT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update an exam' })
  @ApiOkResponse({ type: ExamFindOneResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Exam not found' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateExamDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ExamFindOneResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.update(id, dto, schoolId);
  }

  @Permissions(EXAM_PERMISSIONS.DELETE)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete an exam' })
  @ApiNoContentResponse({ description: 'Exam deleted successfully' })
  @ApiResponse({ status: 404, description: 'Exam not found' })
  @ApiResponse({ status: 409, description: 'Exam has recorded marks' })
  remove(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    const schoolId = req.headers['schoolid'] as string;
    return this.examsService.remove(id, schoolId);
  }
}

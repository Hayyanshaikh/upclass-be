import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const EXAM_TYPES = [
  'Mid-term',
  'Monthly test',
  'Quiz',
  'Practical',
  'Unit test',
] as const;
export type ExamTypeValue = (typeof EXAM_TYPES)[number];

export const EXAM_STATUSES = [
  'Scheduled',
  'Ongoing',
  'Marks pending',
  'Completed',
  'Results published',
] as const;
export type ExamStatusValue = (typeof EXAM_STATUSES)[number];

export const GRADING_SCALES = ['letter', 'percentage', 'pass-fail'] as const;
export type GradingScaleValue = (typeof GRADING_SCALES)[number];

export const EXAM_RESULT_FILTERS = ['Pass', 'Fail'] as const;
export const EXAM_RESULT_SORTS = ['rank', 'percentage', 'name'] as const;
export type ExamResultSortValue = (typeof EXAM_RESULT_SORTS)[number];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class ExamDateSheetEntryInputDto {
  @ApiProperty({ description: 'Subject ID' })
  @IsString()
  @IsNotEmpty()
  subjectId!: string;

  @ApiProperty({ example: '2026-10-20', description: 'Exam date (YYYY-MM-DD)' })
  @IsString()
  @Matches(DATE_PATTERN, { message: 'Date must use format YYYY-MM-DD.' })
  date!: string;

  @ApiProperty({ example: '09:00', description: 'Start time (HH:mm)' })
  @IsString()
  @Matches(TIME_PATTERN, { message: 'Start time must use format HH:mm.' })
  startTime!: string;

  @ApiProperty({ example: 100, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  totalMarks!: number;

  @ApiProperty({ example: 40, minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  passingMarks!: number;
}

export class CreateExamDto {
  @ApiProperty({ example: 'Mid-term Exam' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ enum: EXAM_TYPES })
  @IsIn(EXAM_TYPES)
  type!: ExamTypeValue;

  @ApiPropertyOptional({ example: '1st Term' })
  @IsOptional()
  @IsString()
  term?: string;

  @ApiPropertyOptional({ example: '2026-27' })
  @IsOptional()
  @IsString()
  academicYear?: string;

  @ApiProperty({ example: '2026-10-20', description: 'Start date (YYYY-MM-DD)' })
  @IsString()
  @Matches(DATE_PATTERN, { message: 'Start date must use format YYYY-MM-DD.' })
  startDate!: string;

  @ApiProperty({ example: '2026-10-30', description: 'End date (YYYY-MM-DD)' })
  @IsString()
  @Matches(DATE_PATTERN, { message: 'End date must use format YYYY-MM-DD.' })
  endDate!: string;

  @ApiProperty({ type: [String], description: 'Class IDs included in the exam' })
  @IsArray()
  @ArrayMinSize(1, { message: 'Select at least one class.' })
  @IsString({ each: true })
  classIds!: string[];

  @ApiProperty({ type: [ExamDateSheetEntryInputDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one date sheet subject.' })
  @ValidateNested({ each: true })
  @Type(() => ExamDateSheetEntryInputDto)
  dateSheet!: ExamDateSheetEntryInputDto[];

  @ApiProperty({ example: 40, minimum: 0, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  passingPercentage!: number;

  @ApiProperty({ enum: GRADING_SCALES })
  @IsIn(GRADING_SCALES)
  gradingScale!: GradingScaleValue;

  @ApiProperty({ example: true })
  @IsBoolean()
  showRank!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  notifyParents!: boolean;
}

export class UpdateExamDto extends PartialType(CreateExamDto) {}

export class FindExamsQueryDto {
  @ApiPropertyOptional({ description: 'Exam name' })
  @IsOptional()
  @IsString()
  searchKey?: string;

  @ApiPropertyOptional({ enum: EXAM_TYPES })
  @IsOptional()
  @IsIn(EXAM_TYPES)
  type?: ExamTypeValue;

  @ApiPropertyOptional({ enum: EXAM_STATUSES })
  @IsOptional()
  @IsIn(EXAM_STATUSES)
  status?: ExamStatusValue;

  @ApiPropertyOptional({ description: 'Class ID' })
  @IsOptional()
  @IsString()
  classId?: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class FindExamMarksQueryDto {
  @ApiProperty({ description: 'Exam subject ID (date sheet entry)' })
  @IsString()
  @IsNotEmpty()
  examSubjectId!: string;

  @ApiProperty({ description: 'Class section ID' })
  @IsString()
  @IsNotEmpty()
  classSectionId!: string;

  @ApiPropertyOptional({ description: 'Student name or roll number' })
  @IsOptional()
  @IsString()
  searchKey?: string;
}

export class ExamMarkRecordDto {
  @ApiProperty({ description: 'Student ID' })
  @IsString()
  @IsNotEmpty()
  studentId!: string;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  marks?: number | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  absent?: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  remarks?: string | null;
}

export class SaveExamMarksDto {
  @ApiProperty({ description: 'Exam subject ID (date sheet entry)' })
  @IsString()
  @IsNotEmpty()
  examSubjectId!: string;

  @ApiProperty({ description: 'Class section ID' })
  @IsString()
  @IsNotEmpty()
  classSectionId!: string;

  @ApiPropertyOptional({
    default: false,
    description: 'True when submitting marks instead of saving a draft',
  })
  @IsOptional()
  @IsBoolean()
  submitted?: boolean;

  @ApiProperty({ type: [ExamMarkRecordDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExamMarkRecordDto)
  records!: ExamMarkRecordDto[];
}

export class FindExamResultsQueryDto {
  @ApiPropertyOptional({ description: 'Class section ID' })
  @IsOptional()
  @IsString()
  classSectionId?: string;

  @ApiPropertyOptional({ enum: EXAM_RESULT_FILTERS })
  @IsOptional()
  @IsIn(EXAM_RESULT_FILTERS)
  result?: 'Pass' | 'Fail';

  @ApiPropertyOptional({ enum: EXAM_RESULT_SORTS, default: 'rank' })
  @IsOptional()
  @IsIn(EXAM_RESULT_SORTS)
  sort?: ExamResultSortValue;

  @ApiPropertyOptional({ description: 'Student name or roll number' })
  @IsOptional()
  @IsString()
  searchKey?: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class PublishExamResultsDto {
  @ApiPropertyOptional({
    default: true,
    description: 'Notify parents about published results',
  })
  @IsOptional()
  @IsBoolean()
  notifyParents?: boolean;
}

export class ResultCardQueryDto {
  @ApiProperty({ description: 'Student ID' })
  @IsString()
  @IsNotEmpty()
  studentId!: string;
}

export class FindResultCardsQueryDto {
  @ApiPropertyOptional({ description: 'Class section ID' })
  @IsOptional()
  @IsString()
  classSectionId?: string;
}

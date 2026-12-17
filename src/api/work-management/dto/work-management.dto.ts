import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  WorkEntryStatus,
  WorkEntryType,
} from '../../../generated/prisma/client.ts';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class WorkEntryAttachmentInputDto {
  @ApiProperty({ example: 'worksheet.pdf' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ example: 'https://res.cloudinary.com/.../worksheet.pdf' })
  @IsString()
  @IsNotEmpty()
  url!: string;
}

export class CreateWorkEntrySubjectDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Subject ID (null for a general daily diary row; required otherwise)',
  })
  @IsOptional()
  @IsString()
  subjectId?: string | null;

  @ApiPropertyOptional({
    example: 'Chapter 3 - Exercise 3.1',
    description: 'Required before publishing',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Chapter 3',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  chapter?: string | null;

  @ApiPropertyOptional({
    example: 'Solve questions 1 to 10 from page 45.',
    description: 'Required before publishing',
  })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @ApiPropertyOptional({
    type: String,
    example: '45-47',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bookPage?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: 'Exercise 3.1',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  exercise?: string | null;

  @ApiPropertyOptional({ type: [WorkEntryAttachmentInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => WorkEntryAttachmentInputDto)
  attachments?: WorkEntryAttachmentInputDto[];
}

export class CreateWorkEntryDto {
  @ApiProperty({ enum: WorkEntryType })
  @IsEnum(WorkEntryType)
  type!: WorkEntryType;

  @ApiPropertyOptional({
    enum: WorkEntryStatus,
    default: WorkEntryStatus.DRAFT,
    description: 'Draft or published',
  })
  @IsOptional()
  @IsEnum(WorkEntryStatus)
  status?: WorkEntryStatus;

  @ApiProperty({ description: 'Class ID' })
  @IsString()
  @IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Class section ID' })
  @IsString()
  @IsNotEmpty()
  classSectionId!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Assigned teacher ID (send null to clear)',
  })
  @IsOptional()
  @IsString()
  teacherId?: string | null;

  @ApiProperty({ example: '2026-12-17' })
  @IsString()
  @Matches(DATE_PATTERN, { message: 'Date must use format YYYY-MM-DD.' })
  date!: string;

  @ApiPropertyOptional({
    example: '2026-12-20',
    description: 'Due date (optional)',
  })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN, { message: 'Due date must use format YYYY-MM-DD.' })
  dueDate?: string;

  @ApiProperty({
    type: [CreateWorkEntrySubjectDto],
    description:
      'Per-subject details (at least one subject for class work/homework; daily diary may use a single general row with subjectId null)',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CreateWorkEntrySubjectDto)
  subjects!: CreateWorkEntrySubjectDto[];
}

export class UpdateWorkEntryDto extends PartialType(CreateWorkEntryDto) {}

export class FindWorkEntriesQueryDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    description: 'Maximum number of work entries to return',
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
    description: 'Number of work entries to skip',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  @ApiPropertyOptional({ enum: WorkEntryType })
  @IsOptional()
  @IsEnum(WorkEntryType)
  type?: WorkEntryType;

  @ApiPropertyOptional({ enum: WorkEntryStatus })
  @IsOptional()
  @IsEnum(WorkEntryStatus)
  status?: WorkEntryStatus;

  @ApiPropertyOptional({ type: String, description: 'Filter by class' })
  @IsOptional()
  @IsString()
  classId?: string;

  @ApiPropertyOptional({ type: String, description: 'Filter by class section' })
  @IsOptional()
  @IsString()
  classSectionId?: string;

  @ApiPropertyOptional({ type: String, description: 'Filter by subject' })
  @IsOptional()
  @IsString()
  subjectId?: string;

  @ApiPropertyOptional({ type: String, description: 'Filter by teacher' })
  @IsOptional()
  @IsString()
  teacherId?: string;

  @ApiPropertyOptional({
    type: String,
    example: '2026-12-01',
    description: 'Filter from date (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN, { message: 'From date must use format YYYY-MM-DD.' })
  dateFrom?: string;

  @ApiPropertyOptional({
    type: String,
    example: '2026-12-31',
    description: 'Filter to date (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN, { message: 'To date must use format YYYY-MM-DD.' })
  dateTo?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Subject title, chapter, description, subject, teacher or class name',
  })
  @IsOptional()
  @IsString()
  searchKey?: string;
}

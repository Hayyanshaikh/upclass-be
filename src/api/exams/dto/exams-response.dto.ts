import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EXAM_STATUSES,
  EXAM_TYPES,
  GRADING_SCALES,
} from './exams.dto.ts';

export class ExamClassSectionOptionDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  classId: string;

  @ApiProperty({ example: 'Class 1' })
  className: string;

  @ApiProperty({ example: 'A' })
  sectionName: string;

  @ApiProperty({ example: 'Class 1-A' })
  label: string;
}

export class ExamDateSheetItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ type: String, nullable: true })
  subjectId: string | null;

  @ApiProperty({ example: 'Mathematics' })
  subject: string;

  @ApiProperty({ example: '2026-10-20' })
  date: string;

  @ApiProperty({ example: '09:00' })
  startTime: string;

  @ApiProperty({ example: 100 })
  totalMarks: number;

  @ApiProperty({ example: 40 })
  passingMarks: number;
}

export class ExamDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'Mid-term Exam' })
  name: string;

  @ApiProperty({ enum: EXAM_TYPES })
  type: string;

  @ApiProperty({ type: String, nullable: true })
  term: string | null;

  @ApiProperty({ type: String, nullable: true })
  academicYear: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  startDate: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  endDate: Date;

  @ApiProperty({ type: [String] })
  classIds: string[];

  @ApiProperty({ example: 'Class 8, Class 9' })
  classes: string;

  @ApiProperty({ type: [ExamClassSectionOptionDto] })
  classSections: ExamClassSectionOptionDto[];

  @ApiProperty({ example: 7, description: 'Number of date sheet subjects' })
  subjects: number;

  @ApiProperty({ type: [ExamDateSheetItemDto] })
  dateSheet: ExamDateSheetItemDto[];

  @ApiProperty({ enum: EXAM_STATUSES })
  status: string;

  @ApiProperty({ example: 40 })
  passingPercentage: number;

  @ApiProperty({ enum: GRADING_SCALES })
  gradingScale: string;

  @ApiProperty()
  showRank: boolean;

  @ApiProperty()
  notifyParents: boolean;

  @ApiProperty()
  isPublished: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  publishedAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class ExamFindOneResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: ExamDto })
  data: ExamDto;
}

export class ExamsListResponseDto {
  @ApiProperty({ type: [ExamDto] })
  data: ExamDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

export class ExamMarkStudentRowDto {
  @ApiProperty()
  studentId: string;

  @ApiProperty({ example: '000100' })
  roll: string;

  @ApiProperty({ example: 'Ayesha Khan' })
  name: string;

  @ApiProperty({ type: Number, nullable: true })
  marks: number | null;

  @ApiProperty()
  absent: boolean;

  @ApiProperty({ type: String, nullable: true })
  remarks: string | null;
}

export class ExamMarksDataDto {
  @ApiProperty({ type: ExamDateSheetItemDto })
  subject: ExamDateSheetItemDto;

  @ApiProperty({ type: ExamClassSectionOptionDto })
  classSection: ExamClassSectionOptionDto;

  @ApiProperty({ type: [ExamMarkStudentRowDto] })
  students: ExamMarkStudentRowDto[];

  @ApiProperty()
  total: number;
}

export class ExamMarksResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: ExamMarksDataDto })
  data: ExamMarksDataDto;
}

export class SaveExamMarksResultDto {
  @ApiProperty({ example: 38 })
  saved: number;

  @ApiProperty()
  submitted: boolean;
}

export class SaveExamMarksResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: SaveExamMarksResultDto })
  data: SaveExamMarksResultDto;
}

export class ExamResultRowDto {
  @ApiProperty({ description: 'Student ID' })
  id: string;

  @ApiProperty({ description: 'Student ID' })
  studentId: string;

  @ApiProperty()
  rank: number;

  @ApiProperty()
  name: string;

  @ApiProperty()
  roll: string;

  @ApiProperty()
  total: number;

  @ApiProperty()
  maximum: number;

  @ApiProperty({ example: 89 })
  percentage: number;

  @ApiProperty({ example: 'A' })
  grade: string;

  @ApiProperty({ enum: ['Pass', 'Fail'] })
  result: string;
}

export class ExamResultsSummaryDto {
  @ApiProperty({ example: 'Class 8-A' })
  className: string;

  @ApiProperty()
  passed: number;

  @ApiProperty()
  failed: number;

  @ApiProperty()
  totalStudents: number;
}

export class ExamResultsResponseDto {
  @ApiProperty({ type: [ExamResultRowDto] })
  data: ExamResultRowDto[];

  @ApiProperty()
  total: number;

  @ApiProperty({ type: ExamResultsSummaryDto })
  summary: ExamResultsSummaryDto;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

export class ResultCardSchoolDto {
  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  address: string | null;

  @ApiProperty({ type: String, nullable: true })
  phone: string | null;

  @ApiProperty({ type: String, nullable: true })
  logo: string | null;
}

export class ResultCardExamDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: EXAM_TYPES })
  type: string;

  @ApiProperty({ type: String, nullable: true })
  term: string | null;

  @ApiProperty({ type: String, nullable: true })
  academicYear: string | null;
}

export class ResultCardStudentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  roll: string;

  @ApiProperty()
  guardian: string;

  @ApiProperty({ example: 'Class 8' })
  className: string;

  @ApiProperty({ type: String, nullable: true })
  sectionName: string | null;

  @ApiProperty({ example: 'Class 8-A' })
  classLabel: string;
}

export class ResultCardSubjectDto {
  @ApiProperty()
  subject: string;

  @ApiProperty()
  total: number;

  @ApiProperty()
  passing: number;

  @ApiProperty({ example: 92 })
  obtained: number;

  @ApiProperty()
  absent: boolean;

  @ApiProperty({ example: 'A+' })
  grade: string;
}

export class ResultCardTotalsDto {
  @ApiProperty()
  total: number;

  @ApiProperty()
  obtained: number;

  @ApiProperty({ example: 89 })
  percentage: number;

  @ApiProperty({ example: 'A' })
  grade: string;

  @ApiProperty({ enum: ['Pass', 'Fail'] })
  result: string;

  @ApiProperty({ type: Number, nullable: true })
  rank: number | null;

  @ApiProperty()
  totalStudents: number;
}

export class ResultCardDataDto {
  @ApiProperty({ type: ResultCardSchoolDto })
  school: ResultCardSchoolDto;

  @ApiProperty({ type: ResultCardExamDto })
  exam: ResultCardExamDto;

  @ApiProperty({ type: ResultCardStudentDto })
  student: ResultCardStudentDto;

  @ApiProperty({ type: [ResultCardSubjectDto] })
  subjects: ResultCardSubjectDto[];

  @ApiProperty({ type: ResultCardTotalsDto })
  totals: ResultCardTotalsDto;

  @ApiProperty({ type: String, nullable: true })
  remarks: string | null;

  @ApiProperty()
  showRank: boolean;

  @ApiProperty()
  isPublished: boolean;
}

export class ResultCardResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: ResultCardDataDto })
  data: ResultCardDataDto;
}

export class ResultCardsResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: [ResultCardDataDto] })
  data: ResultCardDataDto[];
}

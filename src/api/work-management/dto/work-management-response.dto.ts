import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  SubjectStatus,
  SubjectType,
  WorkEntryStatus,
  WorkEntryType,
} from '../../../generated/prisma/client.ts';

export class WorkEntryAttachmentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  url: string;
}

export class WorkEntrySubjectDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ type: String, nullable: true })
  subjectId: string | null;

  @ApiProperty({ type: String, nullable: true })
  subjectName: string | null;

  @ApiProperty({ type: String, nullable: true })
  subjectCode: string | null;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, nullable: true })
  chapter: string | null;

  @ApiProperty()
  description: string;

  @ApiProperty({ type: String, nullable: true })
  bookPage: string | null;

  @ApiProperty({ type: String, nullable: true })
  exercise: string | null;

  @ApiProperty({ type: [WorkEntryAttachmentDto] })
  attachments: WorkEntryAttachmentDto[];
}

export class WorkEntryClassDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
}

export class WorkEntryClassSectionDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: 'Section name' })
  name: string;
}

export class WorkEntryTeacherDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty({ type: String, nullable: true })
  lastName: string | null;

  @ApiProperty({ type: String, nullable: true })
  employeeId: string | null;
}

export class WorkEntryCreatorDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
}

export class WorkEntryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  schoolId: string;

  @ApiProperty({ enum: WorkEntryType })
  type: WorkEntryType;

  @ApiProperty({ enum: WorkEntryStatus })
  status: WorkEntryStatus;

  @ApiProperty({ type: Date, nullable: true })
  publishedAt: Date | null;

  @ApiProperty()
  classId: string;

  @ApiProperty()
  classSectionId: string;

  @ApiProperty({ type: String, nullable: true })
  teacherId: string | null;

  @ApiProperty({ type: Date })
  date: Date;

  @ApiProperty({ type: Date, nullable: true })
  dueDate: Date | null;

  @ApiProperty({ type: String, nullable: true })
  createdByUserId: string | null;

  @ApiProperty({
    description: 'Whether the current user can edit or delete this entry',
  })
  canManage: boolean;

  @ApiProperty({ type: Date })
  createdAt: Date;

  @ApiProperty({ type: Date })
  updatedAt: Date;

  @ApiPropertyOptional({ type: WorkEntryClassDto })
  class?: WorkEntryClassDto;

  @ApiPropertyOptional({ type: WorkEntryClassSectionDto })
  classSection?: WorkEntryClassSectionDto;

  @ApiPropertyOptional({ type: [WorkEntrySubjectDto] })
  subjects?: WorkEntrySubjectDto[];

  @ApiPropertyOptional({ type: WorkEntryTeacherDto, nullable: true })
  teacher?: WorkEntryTeacherDto | null;

  @ApiPropertyOptional({ type: WorkEntryCreatorDto, nullable: true })
  createdByUser?: WorkEntryCreatorDto | null;
}

export class WorkEntriesResponseDto {
  @ApiProperty({ type: [WorkEntryDto] })
  data: WorkEntryDto[];

  @ApiProperty({ description: 'Total work entries matching the filters' })
  total: number;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

export class WorkEntryFindOneResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: WorkEntryDto })
  data: WorkEntryDto;
}

export class WorkEntryDeleteResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;
}

export class WorkSubjectOptionDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;

  @ApiProperty({ enum: SubjectType })
  type: SubjectType;

  @ApiProperty({ enum: SubjectStatus })
  status: SubjectStatus;

  @ApiProperty()
  hasPractical: boolean;

  @ApiProperty()
  defaultTotalMarks: number;

  @ApiProperty()
  defaultPassingMarks: number;
}

export class WorkSubjectOptionsResponseDto {
  @ApiProperty({ type: [WorkSubjectOptionDto] })
  data: WorkSubjectOptionDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

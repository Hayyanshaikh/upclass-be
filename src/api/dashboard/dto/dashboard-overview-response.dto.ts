import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DashboardStatsDto {
  @ApiProperty()
  students: number;

  @ApiProperty()
  teachers: number;

  @ApiProperty()
  classes: number;

  @ApiProperty()
  sections: number;

  @ApiProperty()
  subjects: number;

  @ApiProperty({ type: Number, nullable: true })
  studentAttendancePercent: number | null;

  @ApiProperty({ type: Number, nullable: true })
  teacherAttendancePercent: number | null;

  @ApiProperty()
  pendingLeaveRequests: number;
}

export class DashboardChartPointDto {
  @ApiProperty()
  label: string;

  @ApiProperty()
  present: number;

  @ApiProperty()
  absent: number;

  @ApiProperty()
  late: number;
}

export class DashboardAttendanceDto {
  @ApiProperty({ type: [DashboardChartPointDto] })
  student: DashboardChartPointDto[];

  @ApiProperty({ type: [DashboardChartPointDto] })
  teacher: DashboardChartPointDto[];
}

export class DashboardPendingTasksDto {
  @ApiProperty()
  studentLeaves: number;

  @ApiProperty()
  teacherLeaves: number;

  @ApiProperty()
  attendanceNotMarked: number;
}

export class DashboardClassDistributionDto {
  @ApiProperty()
  label: string;

  @ApiProperty()
  value: number;
}

export class DashboardTimetableLessonDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  time: string;

  @ApiProperty()
  className: string;

  @ApiProperty()
  subject: string;

  @ApiProperty()
  teacher: string;

  @ApiProperty({ type: String, nullable: true })
  room: string | null;
}

export const DASHBOARD_ACTIVITY_TYPES = [
  'admission',
  'attendance',
  'leave',
] as const;

export type DashboardActivityType = (typeof DASHBOARD_ACTIVITY_TYPES)[number];

export class DashboardActivityDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: DASHBOARD_ACTIVITY_TYPES })
  type: DashboardActivityType;

  @ApiProperty()
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ description: 'ISO timestamp' })
  date: string;
}

export class DashboardOverviewDataDto {
  @ApiProperty({ type: DashboardStatsDto })
  stats: DashboardStatsDto;

  @ApiProperty({ type: DashboardAttendanceDto })
  attendance: DashboardAttendanceDto;

  @ApiProperty({ type: DashboardPendingTasksDto })
  pendingTasks: DashboardPendingTasksDto;

  @ApiProperty({ type: [DashboardClassDistributionDto] })
  classDistribution: DashboardClassDistributionDto[];

  @ApiProperty({ type: [DashboardTimetableLessonDto] })
  todayTimetable: DashboardTimetableLessonDto[];

  @ApiProperty({ type: [DashboardActivityDto] })
  recentActivities: DashboardActivityDto[];
}

export class DashboardOverviewResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: DashboardOverviewDataDto })
  data: DashboardOverviewDataDto;
}

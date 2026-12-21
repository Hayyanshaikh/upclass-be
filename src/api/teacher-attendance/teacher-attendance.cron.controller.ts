import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { TeacherAttendanceService } from './teacher-attendance.service.ts';
import type { TeacherAttendanceAutoAbsentResponseDto } from './dto/teacher-attendance-response.dto.ts';

// Must be registered before TeacherAttendanceController so the static
// `auto-absent` segment is not captured by the `:id` route.
@ApiExcludeController()
@Controller('teacher-attendance')
export class TeacherAttendanceCronController {
  constructor(
    private readonly teacherAttendanceService: TeacherAttendanceService,
  ) {}

  @Get('auto-absent')
  @HttpCode(HttpStatus.OK)
  autoAbsent(
    @Headers('authorization') authorization?: string,
  ): Promise<TeacherAttendanceAutoAbsentResponseDto> {
    const secret = process.env.CRON_SECRET?.trim();

    if (secret && authorization !== `Bearer ${secret}`) {
      throw new UnauthorizedException('Invalid cron secret.');
    }

    return this.teacherAttendanceService.autoAbsent();
  }
}

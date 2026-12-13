import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateNotificationSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  pushEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  emailEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  smsEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  leaveCreated?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  leaveDecision?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  timetableChange?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  attendanceReminder?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoAbsentDigest?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  subscriptionExpiry?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  academicTermReminder?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  feePayment?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  feeStructureChange?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  feeDueReminder?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  feeOverdueDigest?: boolean;
}

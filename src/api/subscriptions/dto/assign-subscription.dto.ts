import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class AssignSubscriptionDto {
  @ApiProperty({ example: 'school_id' })
  @IsString()
  @IsNotEmpty()
  schoolId!: string;

  @ApiProperty({ example: 'plan_id' })
  @IsString()
  @IsNotEmpty()
  planId!: string;

  @ApiPropertyOptional({ enum: ['TRIAL', 'ACTIVE'], default: 'ACTIVE' })
  @IsOptional()
  @IsIn(['TRIAL', 'ACTIVE'])
  status?: 'TRIAL' | 'ACTIVE';

  @ApiPropertyOptional({ example: '2026-11-28T00:00:00.000Z' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2027-11-28T00:00:00.000Z' })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
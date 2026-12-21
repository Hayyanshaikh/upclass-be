import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateSubscriptionRequestDto {
  @ApiProperty({ example: 'plan_id' })
  @IsString()
  @IsNotEmpty()
  planId!: string;

  @ApiPropertyOptional({ enum: ['TRIAL', 'ACTIVE'], default: 'ACTIVE' })
  @IsOptional()
  @IsIn(['TRIAL', 'ACTIVE'])
  status?: 'TRIAL' | 'ACTIVE';

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
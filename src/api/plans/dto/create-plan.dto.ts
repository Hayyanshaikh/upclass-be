import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  IsDate,
} from 'class-validator';
import { BillingCycle } from '../../../generated/prisma/client.ts';

export class CreatePlanDto {
  @ApiProperty({ example: 'Fee Management Only', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ example: 5000, minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ enum: BillingCycle, default: BillingCycle.MONTHLY })
  @IsOptional()
  @IsEnum(BillingCycle)
  billingCycle?: BillingCycle;

  @ApiPropertyOptional({ example: 14, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  trialDays?: number;

  @ApiPropertyOptional({
    example: 30,
    minimum: 0,
    description: 'Custom duration in days (required when billing cycle is CUSTOM).',
  })
  @IsOptional()
  @ValidateIf((o) => o.billingCycle === BillingCycle.CUSTOM)
  @IsInt()
  @Min(0)
  customDays?: number;

  @ApiPropertyOptional({ type: Date, nullable: true })
  @IsOptional()
  @ValidateIf((o) => o.billingCycle === BillingCycle.CUSTOM)
  @Type(() => Date)
  @IsDate()
  customStartDate?: Date;

  @ApiPropertyOptional({ type: Date, nullable: true })
  @IsOptional()
  @ValidateIf((o) => o.billingCycle === BillingCycle.CUSTOM)
  @Type(() => Date)
  @IsDate()
  customEndDate?: Date;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({
    type: [String],
    example: ['fees', 'fee_structure'],
    description: 'Module keys included in this plan.',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  moduleKeys?: string[];
}
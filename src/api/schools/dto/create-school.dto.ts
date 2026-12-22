import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSchoolSetupDto {
  @ApiPropertyOptional({
    type: [String],
    description: 'Class names to seed, e.g. ["1", "2", "3"]',
  })
  @IsOptional()
  @IsString({ each: true })
  classes?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Section names to seed, e.g. ["A", "B"]',
  })
  @IsOptional()
  @IsString({ each: true })
  sections?: string[];

  @ApiPropertyOptional({
    description: 'Opening time in HH:mm format, e.g. "08:00"',
  })
  @IsOptional()
  @IsString()
  openingTime?: string;

  @ApiPropertyOptional({
    description: 'Closing time in HH:mm format, e.g. "13:10"',
  })
  @IsOptional()
  @IsString()
  closingTime?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Working days, e.g. ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"]',
  })
  @IsOptional()
  @IsString({ each: true })
  workingDays?: string[];
}

export class CreateSchoolDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'school@example.com' })
  @IsEmail()
  @IsNotEmpty({ message: 'Email is required.' })
  email!: string;

  @ApiProperty({ example: '0300-1234567' })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required.' })
  @Matches(/^\+?[\d\s\-()]{7,20}$/, {
    message: 'Phone number must be a valid format.',
  })
  phone!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  address?: string | null;

  @ApiPropertyOptional({ type: Boolean, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean | null;

  // School Admin Details

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  adminPassword!: string;

  @ApiPropertyOptional({ type: CreateSchoolSetupDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CreateSchoolSetupDto)
  setup?: CreateSchoolSetupDto;
}

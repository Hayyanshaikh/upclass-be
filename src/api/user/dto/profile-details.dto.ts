import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Gender, MaritalStatus } from '../../../generated/prisma/client.ts';
import {
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class TeacherProfileDetailsDto {
  @ApiProperty()
  teacherId!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  dateOfBirth?: string | null;

  @ApiPropertyOptional({ enum: Gender, nullable: true })
  gender?: Gender | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  cnicNo?: string | null;

  @ApiPropertyOptional({ enum: MaritalStatus, nullable: true })
  maritalStatus?: MaritalStatus | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  employeeId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  qualification?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  address?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  imageUrl?: string | null;
}

export class ProfileDetailsResponseDto {
  @ApiProperty()
  statusCode!: number;

  @ApiProperty()
  message!: string;

  @ApiPropertyOptional({ type: TeacherProfileDetailsDto, nullable: true })
  data!: TeacherProfileDetailsDto | null;
}

export class UpdateProfileDetailsDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  dateOfBirth?: Date | null;

  @ApiPropertyOptional({ enum: Gender, nullable: true })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^\d{5}-\d{7}-\d$/, {
    message: 'CNIC must use format 00000-0000000-0.',
  })
  cnicNo?: string | null;

  @ApiPropertyOptional({ enum: MaritalStatus, nullable: true })
  @IsOptional()
  @IsEnum(MaritalStatus)
  maritalStatus?: MaritalStatus | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  employeeId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  qualification?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  imagePublicId?: string | null;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PermissionDataDto } from '../../permissions/dto/permission-response.dto.ts';
import { SubscriptionSummaryDto } from '../../subscriptions/dto/subscription-response.dto.ts';

export class PermissionKey {
  @ApiProperty()
  key: string;
}
export class RoleSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ example: 'super_admin' })
  slug: string;

  @ApiPropertyOptional({ type: () => [PermissionKey] })
  permissions?: PermissionKey[];
}

export class LoginSchoolDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ type: SubscriptionSummaryDto, nullable: true })
  subscription?: SubscriptionSummaryDto | null;
}

export class LoginResponseUserDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  phone?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  imageUrl?: string | null;

  @ApiPropertyOptional()
  roleId?: string;

  @ApiPropertyOptional({ type: () => RoleSummaryDto })
  role?: RoleSummaryDto;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  isSystem: boolean;

  @ApiPropertyOptional({ type: () => LoginSchoolDto })
  school?: LoginSchoolDto;
}

export class LoginResponseDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;

  @ApiProperty({ type: LoginResponseUserDto })
  user: LoginResponseUserDto;
}

export class UserResponseDto {
  @ApiProperty({ type: [LoginResponseUserDto] })
  data: LoginResponseUserDto[];

  @ApiProperty({ description: 'Total users matching the filters' })
  total: number;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;

  @ApiPropertyOptional()
  warning?: string;
}

export class UserFindOneResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: LoginResponseUserDto })
  data: LoginResponseUserDto;

  @ApiPropertyOptional()
  warning?: string;
}

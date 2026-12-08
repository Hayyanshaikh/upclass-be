import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiResponse,
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

import { UserService } from './user.service.ts';
import { CreateUserDto } from './dto/create-user.dto.ts';
import { UpdateUserDto } from './dto/update-user.dto.ts';
import { UpdateProfileDto } from './dto/update-profile.dto.ts';
import {
  ProfileDetailsResponseDto,
  UpdateProfileDetailsDto,
} from './dto/profile-details.dto.ts';
import { FindUsersQueryDto } from './dto/find-users-query.dto.ts';
import {
  UserFindOneResponseDto,
  UserResponseDto,
} from './dto/user-response.dto.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import { USER_PERMISSIONS } from './entities/user.permission.ts';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @Permissions(USER_PERMISSIONS.CREATE)
  @ApiOperation({ summary: 'Create a user' })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  create(
    @Body() dto: CreateUserDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserFindOneResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.userService.create(dto, schoolId);
  }

  @Get()
  @Permissions(USER_PERMISSIONS.VIEW)
  @ApiOperation({ summary: 'Get all users' })
  @ApiOkResponse({
    description: 'Users retrieved successfully',
    type: UserResponseDto,
  })
  findAll(
    @Query() query: FindUsersQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserResponseDto> {
    const schoolId = req.headers['schoolid'] as string;
    return this.userService.findAll(query, schoolId);
  }

  @Get('profile')
  @ApiOperation({ summary: 'Get the signed-in user profile' })
  @ApiOkResponse({
    description: 'Profile retrieved successfully',
    type: UserFindOneResponseDto,
  })
  getProfile(@Req() req: AuthenticatedRequest): Promise<UserFindOneResponseDto> {
    return this.userService.findOne(req.user.id);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update the signed-in user profile' })
  @ApiOkResponse({
    description: 'Profile updated successfully',
    type: UserFindOneResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  updateProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserFindOneResponseDto> {
    return this.userService.updateProfile(req.user.id, dto);
  }

  @Get('profile/details')
  @ApiOperation({
    summary: 'Get the signed-in user role-specific profile details',
  })
  @ApiOkResponse({
    description: 'Profile details retrieved successfully',
    type: ProfileDetailsResponseDto,
  })
  getProfileDetails(
    @Req() req: AuthenticatedRequest,
  ): Promise<ProfileDetailsResponseDto> {
    return this.userService.getProfileDetails(req.user.id);
  }

  @Patch('profile/details')
  @ApiOperation({
    summary: 'Update the signed-in user role-specific profile details',
  })
  @ApiOkResponse({
    description: 'Profile details updated successfully',
    type: ProfileDetailsResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  updateProfileDetails(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDetailsDto,
  ): Promise<ProfileDetailsResponseDto> {
    return this.userService.updateProfileDetails(req.user.id, dto);
  }

  @Get(':id')
  @Permissions(USER_PERMISSIONS.LOOKUP)
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiOkResponse({
    description: 'User retrieved successfully',
    type: UserFindOneResponseDto,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  findOne(@Param('id') id: string): Promise<UserFindOneResponseDto> {
    return this.userService.findOne(id);
  }

  @Patch(':id')
  @Permissions(USER_PERMISSIONS.EDIT)
  @ApiOperation({ summary: 'Update a user' })
  @ApiResponse({ status: 200, description: 'User updated successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'User not found' })
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.userService.update(id, dto);
  }

  @Delete(':id')
  @Permissions(USER_PERMISSIONS.DELETE)
  @ApiOperation({ summary: 'Delete a user' })
  @ApiResponse({ status: 200, description: 'User deleted successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 403, description: 'System users cannot be deleted' })
  remove(@Param('id') id: string) {
    return this.userService.remove(id);
  }
}

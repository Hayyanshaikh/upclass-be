import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { SubscriptionsService } from './subscriptions.service.ts';
import { CreateSubscriptionRequestDto } from './dto/create-subscription-request.dto.ts';
import { AssignSubscriptionDto } from './dto/assign-subscription.dto.ts';
import { ReviewSubscriptionRequestDto } from './dto/review-subscription-request.dto.ts';
import { FindSubscriptionRequestsQueryDto } from './dto/find-subscription-requests.dto.ts';
import {
  MyPlanResponseDto,
  SubscriptionHistoryResponseDto,
  SubscriptionRequestResponseDto,
  SubscriptionRequestsResponseDto,
} from './dto/subscription-response.dto.ts';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.ts';
import { PermissionsGuard } from '../auth/guards/permissions.guard.ts';
import { Permissions } from '../auth/decorators/permissions.decorator.ts';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.ts';
import { SUBSCRIPTION_PERMISSIONS } from './entities/subscription.permission.ts';

@ApiTags('Subscriptions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Permissions(SUBSCRIPTION_PERMISSIONS.VIEW)
  @Get('my-plan')
  @ApiOperation({ summary: 'Get the current school subscription' })
  @ApiOkResponse({ type: MyPlanResponseDto })
  @ApiResponse({ status: 400, description: 'School context is required' })
  myPlan(@Req() req: AuthenticatedRequest): Promise<MyPlanResponseDto> {
    this.requireSchoolUser(req);
    return this.subscriptionsService.myPlan(req.user.schoolId);
  }

  @Permissions(SUBSCRIPTION_PERMISSIONS.CREATE)
  @Post('requests')
  @ApiOperation({ summary: 'Send a subscription renew or upgrade request' })
  @ApiCreatedResponse({ type: SubscriptionRequestResponseDto })
  @ApiResponse({ status: 409, description: 'A request is already pending' })
  createRequest(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateSubscriptionRequestDto,
  ): Promise<SubscriptionRequestResponseDto> {
    this.requireSchoolUser(req);
    return this.subscriptionsService.createRequest(
      req.user.id,
      req.user.schoolId,
      dto,
    );
  }

  @Permissions(SUBSCRIPTION_PERMISSIONS.VIEW)
  @Get('requests/my')
  @ApiOperation({ summary: 'Get subscription requests for the current school' })
  @ApiOkResponse({ type: SubscriptionRequestsResponseDto })
  myRequests(
    @Req() req: AuthenticatedRequest,
    @Query() query: FindSubscriptionRequestsQueryDto,
  ): Promise<SubscriptionRequestsResponseDto> {
    this.requireSchoolUser(req);
    return this.subscriptionsService.listRequests(query, req.user.schoolId);
  }

  @Permissions(SUBSCRIPTION_PERMISSIONS.VIEW)
  @Get('requests')
  @ApiOperation({ summary: 'Get all subscription requests (platform)' })
  @ApiOkResponse({ type: SubscriptionRequestsResponseDto })
  listRequests(
    @Req() req: AuthenticatedRequest,
    @Query() query: FindSubscriptionRequestsQueryDto,
  ): Promise<SubscriptionRequestsResponseDto> {
    this.requirePlatformUser(req);
    return this.subscriptionsService.listRequests(query);
  }

  @Permissions(SUBSCRIPTION_PERMISSIONS.EDIT)
  @Patch('requests/:id/approve')
  @ApiOperation({ summary: 'Approve a subscription request' })
  @ApiOkResponse({ type: SubscriptionRequestResponseDto })
  approveRequest(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ReviewSubscriptionRequestDto,
  ): Promise<SubscriptionRequestResponseDto> {
    this.requirePlatformUser(req);
    return this.subscriptionsService.approveRequest(id, req.user.id, dto);
  }

  @Permissions(SUBSCRIPTION_PERMISSIONS.EDIT)
  @Patch('requests/:id/reject')
  @ApiOperation({ summary: 'Reject a subscription request' })
  @ApiOkResponse({ type: SubscriptionRequestResponseDto })
  rejectRequest(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ReviewSubscriptionRequestDto,
  ): Promise<SubscriptionRequestResponseDto> {
    this.requirePlatformUser(req);
    return this.subscriptionsService.rejectRequest(id, req.user.id, dto);
  }

  @Permissions(SUBSCRIPTION_PERMISSIONS.EDIT)
  @Post('assign')
  @ApiOperation({ summary: 'Assign or change a school subscription' })
  @ApiCreatedResponse({ type: MyPlanResponseDto })
  assign(
    @Req() req: AuthenticatedRequest,
    @Body() dto: AssignSubscriptionDto,
  ): Promise<MyPlanResponseDto> {
    this.requirePlatformUser(req);
    return this.subscriptionsService.assign(dto);
  }

  @Permissions(SUBSCRIPTION_PERMISSIONS.VIEW)
  @Get('schools/:schoolId')
  @ApiOperation({ summary: 'Get a school subscription history' })
  @ApiOkResponse({ type: SubscriptionHistoryResponseDto })
  schoolHistory(
    @Req() req: AuthenticatedRequest,
    @Param('schoolId') schoolId: string,
  ): Promise<SubscriptionHistoryResponseDto> {
    this.requirePlatformUser(req);
    return this.subscriptionsService.schoolHistory(schoolId);
  }

  private requireSchoolUser(req: AuthenticatedRequest): void {
    if (!req.user.schoolId) {
      throw new ForbiddenException('School context is required.');
    }
  }

  private requirePlatformUser(req: AuthenticatedRequest): void {
    if (req.user.schoolId) {
      throw new ForbiddenException('Super Admin access is required.');
    }
  }
}
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class NotificationDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ type: String, nullable: true })
  schoolId: string | null;

  @ApiProperty()
  type: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: String, nullable: true })
  linkUrl: string | null;

  @ApiProperty({ type: Date, nullable: true })
  readAt: Date | null;

  @ApiProperty({ type: Date })
  createdAt: Date;
}

export class NotificationsResponseDto {
  @ApiProperty({ type: [NotificationDto] })
  data: NotificationDto[];

  @ApiProperty({ description: 'Total notifications matching the filter' })
  total: number;

  @ApiProperty({ description: 'Total unread notifications of the user' })
  unreadCount: number;

  @ApiProperty()
  message: string;

  @ApiProperty()
  statusCode: number;
}

export class NotificationFindOneResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: NotificationDto })
  data: NotificationDto;
}

export class NotificationUnreadCountDto {
  @ApiProperty()
  count: number;
}

export class NotificationUnreadCountResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: NotificationUnreadCountDto })
  data: NotificationUnreadCountDto;
}

export class NotificationMarkAllResponseDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: NotificationUnreadCountDto })
  data: NotificationUnreadCountDto;
}

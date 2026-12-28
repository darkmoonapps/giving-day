import { ApiProperty } from '@nestjs/swagger';

export class NotificationLogRecipientDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    example: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  })
  id!: string;

  @ApiProperty({ type: String, example: 'Yonatan', nullable: true })
  firstName!: string | null;

  @ApiProperty({ type: String, example: 'Bar', nullable: true })
  lastName!: string | null;
}

export class NotificationLogEntryDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    example: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  })
  id!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    example: '11111111-1111-4111-8111-111111111111',
  })
  cityId!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    example: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  })
  userId!: string;

  @ApiProperty({ type: () => NotificationLogRecipientDto })
  recipient!: NotificationLogRecipientDto;

  @ApiProperty({
    type: String,
    enum: [
      'day_invite',
      'confirm_reminder',
      'unpicked_warning',
      'final_status_reminder',
      'reassigned',
      'change_request_reviewed',
      'membership_approved',
    ],
    example: 'confirm_reminder',
  })
  templateKey!: string;

  @ApiProperty({ type: String, enum: ['push'], example: 'push' })
  channel!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    example: '33333333-3333-4333-8333-333333333333',
    nullable: true,
  })
  dayId!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    example: '16161616-1616-4161-8161-161616161616',
    nullable: true,
  })
  deliveryId!: string | null;

  @ApiProperty({
    type: String,
    enum: ['sent', 'failed', 'clicked'],
    example: 'sent',
  })
  status!: string;

  @ApiProperty({ type: String, example: null, nullable: true })
  error!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-11-13T09:00:00.000Z',
  })
  sentAt!: string;
}

export class CityNotificationLogsResponseDto {
  @ApiProperty({ type: () => [NotificationLogEntryDto] })
  entries!: NotificationLogEntryDto[];

  @ApiProperty({ type: Number, example: 1 })
  page!: number;

  @ApiProperty({ type: Number, example: 20 })
  pageSize!: number;

  @ApiProperty({ type: Number, example: 1 })
  total!: number;
}

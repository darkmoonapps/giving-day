import {
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  NOTIFICATION_LOG_PAGE_SIZE_DEFAULT,
  type CityNotificationLogsResponse,
  type ListCityNotificationLogsQuery,
  type NotificationStatus,
  type TemplateKey,
} from '@giving-day/shared';
import {
  NotificationStatus as PrismaNotificationStatus,
  TemplateKey as PrismaTemplateKey,
} from '@prisma/client';
import type { UserWithMemberships } from '../abilities/ability.factory';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAbilities } from '../auth/decorators/require-abilities.decorator';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CityNotificationLogsResponseDto } from './dto/notification-log-response.dto';
import { NotificationLogsService } from './notification-logs.service';

@ApiTags('notification-logs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AbilitiesGuard)
@Controller('cities/:cityId/notification-logs')
export class NotificationLogsController {
  constructor(
    private readonly notificationLogsService: NotificationLogsService
  ) {}

  @Get()
  @RequireAbilities({ action: 'read', subject: 'NotificationLog' })
  @ApiOperation({
    operationId: 'listCityNotificationLogs',
    summary:
      'List city notification log entries for coordinators (newest first, paged, filterable)',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({
    name: 'pageSize',
    required: false,
    type: Number,
    example: NOTIFICATION_LOG_PAGE_SIZE_DEFAULT,
  })
  @ApiQuery({ name: 'dayId', required: false, type: String, format: 'uuid' })
  @ApiQuery({ name: 'userId', required: false, type: String, format: 'uuid' })
  @ApiQuery({
    name: 'templateKey',
    required: false,
    enum: PrismaTemplateKey,
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: PrismaNotificationStatus,
  })
  @ApiOkResponse({ type: CityNotificationLogsResponseDto })
  async list(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @CurrentUser() user: UserWithMemberships,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query(
      'pageSize',
      new DefaultValuePipe(NOTIFICATION_LOG_PAGE_SIZE_DEFAULT),
      ParseIntPipe
    )
    pageSize: number,
    @Query('dayId') dayId?: string,
    @Query('userId') userId?: string,
    @Query(
      'templateKey',
      new ParseEnumPipe(PrismaTemplateKey, { optional: true })
    )
    templateKey?: TemplateKey,
    @Query(
      'status',
      new ParseEnumPipe(PrismaNotificationStatus, { optional: true })
    )
    status?: NotificationStatus
  ): Promise<CityNotificationLogsResponse> {
    const query: ListCityNotificationLogsQuery = {
      page,
      pageSize,
      ...(dayId !== undefined ? { dayId } : {}),
      ...(userId !== undefined ? { userId } : {}),
      ...(templateKey !== undefined ? { templateKey } : {}),
      ...(status !== undefined ? { status } : {}),
    };
    return this.notificationLogsService.listForCity(cityId, query, user);
  }
}

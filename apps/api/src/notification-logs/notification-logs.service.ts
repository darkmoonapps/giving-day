import { BadRequestException, Injectable } from '@nestjs/common';
import {
  NOTIFICATION_LOG_PAGE_SIZE_DEFAULT,
  cityNotificationLogsResponseSchema,
  listCityNotificationLogsQuerySchema,
  type CityNotificationLogsResponse,
  type ListCityNotificationLogsQuery,
} from '@giving-day/shared';
import type { NotificationStatus, Prisma, TemplateKey } from '@prisma/client';
import {
  AbilityFactory,
  type UserWithMemberships,
} from '../abilities/ability.factory';
import { assertCanOnCity } from '../cities/city-access';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationLogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: AbilityFactory
  ) {}

  async listForCity(
    cityId: string,
    query: ListCityNotificationLogsQuery,
    actor: UserWithMemberships
  ): Promise<CityNotificationLogsResponse> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'read', 'NotificationLog', cityId);

    const parsed = listCityNotificationLogsQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException('notification_logs.invalid_query');
    }

    const page = parsed.data.page;
    const pageSize = parsed.data.pageSize ?? NOTIFICATION_LOG_PAGE_SIZE_DEFAULT;
    const skip = (page - 1) * pageSize;

    const where: Prisma.NotificationLogWhereInput = {
      cityId,
      ...(parsed.data.dayId !== undefined ? { dayId: parsed.data.dayId } : {}),
      ...(parsed.data.userId !== undefined
        ? { userId: parsed.data.userId }
        : {}),
      ...(parsed.data.templateKey !== undefined
        ? { templateKey: parsed.data.templateKey as TemplateKey }
        : {}),
      ...(parsed.data.status !== undefined
        ? { status: parsed.data.status as NotificationStatus }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.notificationLog.count({ where }),
      this.prisma.notificationLog.findMany({
        where,
        orderBy: { sentAt: 'desc' },
        skip,
        take: pageSize,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
    ]);

    return cityNotificationLogsResponseSchema.parse({
      entries: rows.map((row) => ({
        id: row.id,
        cityId: row.cityId,
        userId: row.userId,
        recipient: {
          id: row.user.id,
          firstName: row.user.firstName,
          lastName: row.user.lastName,
        },
        templateKey: row.templateKey,
        channel: row.channel,
        dayId: row.dayId,
        deliveryId: row.deliveryId,
        status: row.status,
        error: row.error,
        sentAt: row.sentAt.toISOString(),
      })),
      page,
      pageSize,
      total,
    });
  }
}

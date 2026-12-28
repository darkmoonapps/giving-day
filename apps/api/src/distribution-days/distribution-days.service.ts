import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  cityPastDistributionDaysStatsSchema,
  dayParticipationsResponseSchema,
  distributionDayCoordinatorSchema,
  distributionDayDashboardSchema,
  distributionDaysResponseSchema,
  distributionDayVolunteerSchema,
  openDayStatusSchema,
  ownDayParticipationSchema,
  respondToDistributionDaySchema,
  updateDistributionDaySchema,
  type CityPastDistributionDaysStats,
  type DayParticipationsResponse,
  type DistributionDay as DistributionDayDto,
  type DistributionDayDashboard,
  type DistributionDaysResponse,
  type OwnDayParticipation,
  type PastDistributionDayStats,
  type VolunteerResponseStatus,
} from '@giving-day/shared';
import type { DeliveryStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';
import type {
  DayParticipation as PrismaDayParticipation,
  DistributionDay as PrismaDistributionDay,
  ParticipationStatus,
} from '@prisma/client';
import {
  AbilityFactory,
  type UserWithMemberships,
} from '../abilities/ability.factory';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  assertActiveVolunteerInCity,
  assertCanOnCity,
} from '../cities/city-access';
import {
  formatDateOnly,
  formatTime,
  normalizeTime,
  parseDateOnly,
  parseTime,
  timeToSeconds,
} from '../common/time-of-day';
import { DeliveriesService } from '../deliveries/deliveries.service';
import { DistributionDayEventsService } from '../events/distribution-day-events.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import type { OpenDistributionDayDto } from './dto/open-distribution-day.dto';
import type { RespondToDistributionDayDto } from './dto/respond-to-distribution-day.dto';
import type { UpdateDistributionDayDto } from './dto/update-distribution-day.dto';

const OPEN_STATUSES = openDayStatusSchema.options;
const CLOSEABLE_STATUSES = new Set(['published', 'in_progress']);
const EDITABLE_STATUSES = new Set(['draft', 'published', 'in_progress']);

function trimToNull(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

interface DeliveryCountTotals {
  unassigned: number;
  assigned: number;
  picked: number;
  delivered: number;
  notDelivered: number;
  cancelled: number;
}

function emptyDeliveryCounts(): DeliveryCountTotals {
  return {
    unassigned: 0,
    assigned: 0,
    picked: 0,
    delivered: 0,
    notDelivered: 0,
    cancelled: 0,
  };
}

function emptyPastDayTotals(): {
  days: number;
  eldersServed: number;
  packagesDelivered: number;
  packagesNotDelivered: number;
  packagesOpen: number;
  volunteersConfirmed: number;
  volunteersDeclined: number;
} {
  return {
    days: 0,
    eldersServed: 0,
    packagesDelivered: 0,
    packagesNotDelivered: 0,
    packagesOpen: 0,
    volunteersConfirmed: 0,
    volunteersDeclined: 0,
  };
}

function incrementDeliveryCount(
  counts: DeliveryCountTotals,
  status: DeliveryStatus
): void {
  switch (status) {
    case 'unassigned':
      counts.unassigned += 1;
      return;
    case 'assigned':
      counts.assigned += 1;
      return;
    case 'picked':
      counts.picked += 1;
      return;
    case 'delivered':
      counts.delivered += 1;
      return;
    case 'not_delivered':
      counts.notDelivered += 1;
      return;
    case 'cancelled':
      counts.cancelled += 1;
      return;
    default: {
      const unexpected: never = status;
      throw new Error(`Unexpected delivery status: ${unexpected}`);
    }
  }
}

@Injectable()
export class DistributionDaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: AbilityFactory,
    private readonly notificationsService: NotificationsService,
    private readonly deliveriesService: DeliveriesService,
    private readonly auditLogs: AuditLogsService,
    private readonly dayEvents: DistributionDayEventsService
  ) {}

  async open(
    cityId: string,
    dto: OpenDistributionDayDto,
    actor: UserWithMemberships
  ): Promise<DistributionDayDto> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'create', 'DistributionDay', cityId);
    await this.requireCity(cityId);

    const settings = await this.prisma.citySettings.findUnique({
      where: { cityId },
    });
    if (!settings) {
      throw new BadRequestException('distribution_days.settings_required');
    }

    const startTime = normalizeTime(
      dto.startTime ?? formatTime(settings.defaultStartTime)
    );
    const endTime = normalizeTime(
      dto.endTime ?? formatTime(settings.defaultEndTime)
    );

    if (timeToSeconds(startTime) >= timeToSeconds(endTime)) {
      throw new BadRequestException('distribution_days.invalid_time_range');
    }

    const date = parseDateOnly(dto.date);
    const publishedAt = new Date();

    let created: PrismaDistributionDay;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const day = await tx.distributionDay.create({
          data: {
            cityId,
            date,
            startTime: parseTime(startTime),
            endTime: parseTime(endTime),
            notesForVolunteers: dto.notesForVolunteers ?? null,
            internalNotes: dto.internalNotes ?? null,
            addOns: dto.addOns ?? [],
            status: 'published',
            publishedAt,
            createdById: actor.id,
          },
        });

        await this.deliveriesService.prefillFromPermanentMatches(tx, {
          cityId,
          dayId: day.id,
          actorId: actor.id,
        });

        await this.auditLogs.record(
          {
            cityId,
            actorId: actor.id,
            action: 'distribution_day.publish',
            entity: 'distribution_day',
            entityId: day.id,
            diff: {
              status: 'published',
            },
            at: publishedAt,
          },
          tx
        );

        return day;
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('distribution_days.duplicate_date');
      }
      throw error;
    }

    await this.notificationsService.announceDistributionDay(created);
    return this.toDto(created, true);
  }

  async update(
    cityId: string,
    dayId: string,
    dto: UpdateDistributionDayDto,
    actor: UserWithMemberships
  ): Promise<DistributionDayDto> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'update', 'DistributionDay', cityId);
    await this.requireCity(cityId);

    const parsed = updateDistributionDaySchema.safeParse(dto);
    if (!parsed.success) {
      throw new BadRequestException('distribution_days.invalid_update');
    }

    const day = await this.requireDay(cityId, dayId);
    if (!EDITABLE_STATUSES.has(day.status)) {
      throw new BadRequestException('distribution_days.cannot_update');
    }

    const startTime = normalizeTime(
      parsed.data.startTime ?? formatTime(day.startTime)
    );
    const endTime = normalizeTime(
      parsed.data.endTime ?? formatTime(day.endTime)
    );

    if (timeToSeconds(startTime) >= timeToSeconds(endTime)) {
      throw new BadRequestException('distribution_days.invalid_time_range');
    }

    const notesForVolunteers =
      parsed.data.notesForVolunteers === undefined
        ? day.notesForVolunteers
        : trimToNull(parsed.data.notesForVolunteers);
    const internalNotes =
      parsed.data.internalNotes === undefined
        ? day.internalNotes
        : trimToNull(parsed.data.internalNotes);
    const addOns =
      parsed.data.addOns === undefined ? day.addOns : parsed.data.addOns;

    const changedFields: string[] = [];
    if (parsed.data.startTime !== undefined) {
      changedFields.push('startTime');
    }
    if (parsed.data.endTime !== undefined) {
      changedFields.push('endTime');
    }
    if (parsed.data.notesForVolunteers !== undefined) {
      changedFields.push('notesForVolunteers');
    }
    if (parsed.data.internalNotes !== undefined) {
      changedFields.push('internalNotes');
    }
    if (parsed.data.addOns !== undefined) {
      changedFields.push('addOns');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.distributionDay.update({
        where: { id: day.id },
        data: {
          startTime: parseTime(startTime),
          endTime: parseTime(endTime),
          notesForVolunteers,
          internalNotes,
          addOns,
        },
      });

      await this.auditLogs.record(
        {
          cityId,
          actorId: actor.id,
          action: 'distribution_day.update',
          entity: 'distribution_day',
          entityId: row.id,
          diff: {
            changedFields: changedFields.join(','),
          },
        },
        tx
      );

      return row;
    });

    return this.toDto(updated, true);
  }

  async list(
    cityId: string,
    actor: UserWithMemberships
  ): Promise<DistributionDaysResponse> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'read', 'DistributionDay', cityId);
    await this.requireCity(cityId);

    const includeInternal = this.canSeeInternal(actor, cityId);
    const days = await this.prisma.distributionDay.findMany({
      where: {
        cityId,
        ...(includeInternal ? {} : { status: { in: [...OPEN_STATUSES] } }),
      },
      orderBy: { date: 'desc' },
    });

    const myParticipationByDayId = includeInternal
      ? new Map<string, OwnDayParticipation>()
      : await this.loadOwnParticipations(
          cityId,
          actor.id,
          days.map((day) => day.id)
        );

    return distributionDaysResponseSchema.parse({
      days: days.map((day) =>
        this.toDto(
          day,
          includeInternal,
          myParticipationByDayId.get(day.id) ?? null
        )
      ),
    });
  }

  async get(
    cityId: string,
    dayId: string,
    actor: UserWithMemberships
  ): Promise<DistributionDayDto> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'read', 'DistributionDay', cityId);
    await this.requireCity(cityId);

    const day = await this.requireDay(cityId, dayId);
    const includeInternal = this.canSeeInternal(actor, cityId);

    if (!includeInternal && !this.isOpen(day.status)) {
      throw new NotFoundException('distribution_days.not_found');
    }

    return this.toDto(
      day,
      includeInternal,
      includeInternal
        ? null
        : await this.loadOwnParticipation(cityId, day.id, actor.id)
    );
  }

  async respond(
    cityId: string,
    dayId: string,
    dto: RespondToDistributionDayDto,
    actor: UserWithMemberships
  ): Promise<OwnDayParticipation> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'create', 'DayParticipation', cityId);
    assertActiveVolunteerInCity(actor, cityId);
    await this.requireCity(cityId);

    const day = await this.requireDay(cityId, dayId);
    if (!this.isOpen(day.status)) {
      throw new BadRequestException('distribution_days.not_open');
    }

    const parsed = respondToDistributionDaySchema.safeParse(dto);
    if (!parsed.success) {
      throw new BadRequestException('distribution_days.invalid_response');
    }

    const payload = parsed.data;
    const respondedAt = new Date();
    const cancelReason =
      payload.status === 'declined' ? payload.cancelReason : null;

    const { participation, unassignedCount } = await this.prisma.$transaction(
      async (tx) => {
        const saved = await tx.dayParticipation.upsert({
          where: {
            dayId_volunteerId: {
              dayId: day.id,
              volunteerId: actor.id,
            },
          },
          create: {
            cityId,
            dayId: day.id,
            volunteerId: actor.id,
            status: payload.status,
            respondedAt,
            cancelReason,
          },
          update: {
            status: payload.status,
            respondedAt,
            cancelReason,
          },
        });

        let cleared = 0;
        if (payload.status === 'declined') {
          const result = await tx.delivery.updateMany({
            where: {
              cityId,
              dayId: day.id,
              volunteerId: actor.id,
              status: { in: ['assigned', 'picked'] },
            },
            data: {
              volunteerId: null,
              status: 'unassigned',
              assignedAt: null,
            },
          });
          cleared = result.count;
        }

        return { participation: saved, unassignedCount: cleared };
      }
    );

    if (payload.status === 'confirmed') {
      this.dayEvents.publish('volunteer-confirmed', {
        dayId: day.id,
        cityId,
      });
    } else {
      this.dayEvents.publish('volunteer-declined', {
        dayId: day.id,
        cityId,
      });
      if (unassignedCount > 0) {
        this.dayEvents.publish('elder-unassigned', {
          dayId: day.id,
          cityId,
        });
      }
    }

    return this.toOwnParticipation(participation);
  }

  async listParticipations(
    cityId: string,
    dayId: string,
    actor: UserWithMemberships
  ): Promise<DayParticipationsResponse> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'read', 'DayParticipation', cityId);
    await this.requireCity(cityId);
    await this.requireDay(cityId, dayId);

    const [volunteers, participations] = await Promise.all([
      this.prisma.cityMembership.findMany({
        where: {
          cityId,
          role: 'volunteer',
          status: 'active',
          user: { archivedAt: null },
        },
        select: {
          userId: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: [
          { user: { lastName: 'asc' } },
          { user: { firstName: 'asc' } },
        ],
      }),
      this.prisma.dayParticipation.findMany({
        where: { cityId, dayId },
      }),
    ]);

    const participationByVolunteerId = new Map(
      participations.map((participation) => [
        participation.volunteerId,
        participation,
      ])
    );

    return dayParticipationsResponseSchema.parse({
      dayId,
      cityId,
      responses: volunteers.map((membership) => {
        const participation = participationByVolunteerId.get(membership.userId);
        const responseStatus = this.toCoordinatorResponseStatus(
          participation?.status
        );

        return {
          volunteerId: membership.userId,
          firstName: membership.user.firstName,
          lastName: membership.user.lastName,
          responseStatus,
          cancelReason:
            responseStatus === 'declined'
              ? (participation?.cancelReason ?? null)
              : null,
          respondedAt: participation?.respondedAt
            ? participation.respondedAt.toISOString()
            : null,
        };
      }),
    });
  }

  async getDashboard(
    cityId: string,
    dayId: string,
    actor: UserWithMemberships
  ): Promise<DistributionDayDashboard> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'read', 'DayParticipation', cityId);
    assertCanOnCity(ability, 'read', 'Delivery', cityId);
    await this.requireCity(cityId);
    const day = await this.requireDay(cityId, dayId);

    const [volunteers, participations, deliveries] = await Promise.all([
      this.prisma.cityMembership.findMany({
        where: {
          cityId,
          role: 'volunteer',
          status: 'active',
          user: { archivedAt: null },
        },
        select: {
          userId: true,
        },
      }),
      this.prisma.dayParticipation.findMany({
        where: { cityId, dayId },
        select: {
          volunteerId: true,
          status: true,
        },
      }),
      this.prisma.delivery.findMany({
        where: { cityId, dayId },
        select: {
          status: true,
          volunteerId: true,
          elder: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      }),
    ]);

    const participationByVolunteerId = new Map(
      participations.map((participation) => [
        participation.volunteerId,
        participation.status,
      ])
    );

    const volunteerCounts = {
      total: volunteers.length,
      confirmed: 0,
      pending: 0,
      declined: 0,
    };

    for (const membership of volunteers) {
      const responseStatus = this.toCoordinatorResponseStatus(
        participationByVolunteerId.get(membership.userId)
      );
      if (responseStatus === 'confirmed') {
        volunteerCounts.confirmed += 1;
      } else if (responseStatus === 'declined') {
        volunteerCounts.declined += 1;
      } else {
        volunteerCounts.pending += 1;
      }
    }

    const deliveryCounts = {
      unassigned: 0,
      assigned: 0,
      picked: 0,
      delivered: 0,
      notDelivered: 0,
      cancelled: 0,
    };
    const unassignedElders: Array<{ elderId: string; fullName: string }> = [];

    for (const row of deliveries) {
      incrementDeliveryCount(deliveryCounts, row.status);
      if (row.volunteerId === null) {
        unassignedElders.push({
          elderId: row.elder.id,
          fullName: row.elder.fullName,
        });
      }
    }

    unassignedElders.sort((left, right) =>
      left.fullName.localeCompare(right.fullName, 'he')
    );

    return distributionDayDashboardSchema.parse({
      dayId: day.id,
      cityId,
      date: formatDateOnly(day.date),
      startTime: formatTime(day.startTime),
      endTime: formatTime(day.endTime),
      status: day.status,
      volunteers: volunteerCounts,
      deliveries: deliveryCounts,
      unassignedElders,
    });
  }

  async getPastDaysStats(
    cityId: string,
    actor: UserWithMemberships
  ): Promise<CityPastDistributionDaysStats> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'read', 'DayParticipation', cityId);
    assertCanOnCity(ability, 'read', 'Delivery', cityId);
    await this.requireCity(cityId);

    const closedDays = await this.prisma.distributionDay.findMany({
      where: { cityId, status: 'closed' },
      orderBy: { date: 'desc' },
      select: {
        id: true,
        date: true,
        status: true,
      },
    });

    if (closedDays.length === 0) {
      return cityPastDistributionDaysStatsSchema.parse({
        cityId,
        days: [],
        totals: emptyPastDayTotals(),
      });
    }

    const dayIds = closedDays.map((day) => day.id);
    const [participations, deliveries] = await Promise.all([
      this.prisma.dayParticipation.findMany({
        where: { cityId, dayId: { in: dayIds } },
        select: {
          dayId: true,
          status: true,
        },
      }),
      this.prisma.delivery.findMany({
        where: { cityId, dayId: { in: dayIds } },
        select: {
          dayId: true,
          status: true,
        },
      }),
    ]);

    const volunteerCountsByDayId = new Map<
      string,
      { confirmed: number; declined: number }
    >();
    for (const participation of participations) {
      const responseStatus = this.toCoordinatorResponseStatus(
        participation.status
      );
      if (responseStatus === 'no_response') {
        continue;
      }
      const current = volunteerCountsByDayId.get(participation.dayId) ?? {
        confirmed: 0,
        declined: 0,
      };
      if (responseStatus === 'confirmed') {
        current.confirmed += 1;
      } else {
        current.declined += 1;
      }
      volunteerCountsByDayId.set(participation.dayId, current);
    }

    const deliveryCountsByDayId = new Map<string, DeliveryCountTotals>();
    for (const delivery of deliveries) {
      const current =
        deliveryCountsByDayId.get(delivery.dayId) ?? emptyDeliveryCounts();
      incrementDeliveryCount(current, delivery.status);
      deliveryCountsByDayId.set(delivery.dayId, current);
    }

    const days: PastDistributionDayStats[] = closedDays.map((day) => {
      const volunteerCounts = volunteerCountsByDayId.get(day.id) ?? {
        confirmed: 0,
        declined: 0,
      };
      const deliveryCounts =
        deliveryCountsByDayId.get(day.id) ?? emptyDeliveryCounts();
      const packagesDelivered = deliveryCounts.delivered;
      const packagesNotDelivered = deliveryCounts.notDelivered;
      const packagesOpen =
        deliveryCounts.unassigned +
        deliveryCounts.assigned +
        deliveryCounts.picked;

      return {
        dayId: day.id,
        date: formatDateOnly(day.date),
        status: day.status,
        eldersServed: packagesDelivered,
        packagesDelivered,
        packagesNotDelivered,
        packagesOpen,
        volunteersConfirmed: volunteerCounts.confirmed,
        volunteersDeclined: volunteerCounts.declined,
      };
    });

    const totals = days.reduce(
      (acc, day) => ({
        days: acc.days + 1,
        eldersServed: acc.eldersServed + day.eldersServed,
        packagesDelivered: acc.packagesDelivered + day.packagesDelivered,
        packagesNotDelivered:
          acc.packagesNotDelivered + day.packagesNotDelivered,
        packagesOpen: acc.packagesOpen + day.packagesOpen,
        volunteersConfirmed: acc.volunteersConfirmed + day.volunteersConfirmed,
        volunteersDeclined: acc.volunteersDeclined + day.volunteersDeclined,
      }),
      emptyPastDayTotals()
    );

    return cityPastDistributionDaysStatsSchema.parse({
      cityId,
      days,
      totals,
    });
  }

  async close(
    cityId: string,
    dayId: string,
    actor: UserWithMemberships
  ): Promise<DistributionDayDto> {
    const ability = this.abilityFactory.createForUser(actor);
    assertCanOnCity(ability, 'close', 'DistributionDay', cityId);
    await this.requireCity(cityId);

    const day = await this.requireDay(cityId, dayId);

    if (day.status === 'closed') {
      throw new ConflictException('distribution_days.already_closed');
    }

    if (!CLOSEABLE_STATUSES.has(day.status)) {
      throw new BadRequestException('distribution_days.cannot_close');
    }

    const closed = await this.prisma.distributionDay.update({
      where: { id: day.id },
      data: {
        status: 'closed',
        closedAt: new Date(),
      },
    });

    return this.toDto(closed, true);
  }

  private async requireCity(cityId: string): Promise<void> {
    const city = await this.prisma.city.findUnique({
      where: { id: cityId },
    });
    if (!city || city.archivedAt) {
      throw new NotFoundException('cities.not_found');
    }
  }

  private async requireDay(
    cityId: string,
    dayId: string
  ): Promise<PrismaDistributionDay> {
    const day = await this.prisma.distributionDay.findFirst({
      where: { id: dayId, cityId },
    });
    if (!day) {
      throw new NotFoundException('distribution_days.not_found');
    }
    return day;
  }

  private canSeeInternal(actor: UserWithMemberships, cityId: string): boolean {
    if (actor.isSuperAdmin) {
      return true;
    }

    return actor.memberships.some(
      (membership) =>
        membership.cityId === cityId &&
        membership.role === 'coordinator' &&
        membership.status === 'active'
    );
  }

  private isOpen(status: PrismaDistributionDay['status']): boolean {
    return status === 'published' || status === 'in_progress';
  }

  private async loadOwnParticipation(
    cityId: string,
    dayId: string,
    volunteerId: string
  ): Promise<OwnDayParticipation | null> {
    const row = await this.prisma.dayParticipation.findUnique({
      where: {
        dayId_volunteerId: { dayId, volunteerId },
      },
    });

    if (!row || row.cityId !== cityId) {
      return null;
    }

    return this.toOwnParticipationOrNull(row);
  }

  private async loadOwnParticipations(
    cityId: string,
    volunteerId: string,
    dayIds: string[]
  ): Promise<Map<string, OwnDayParticipation>> {
    const byDayId = new Map<string, OwnDayParticipation>();
    if (dayIds.length === 0) {
      return byDayId;
    }

    const rows = await this.prisma.dayParticipation.findMany({
      where: {
        cityId,
        volunteerId,
        dayId: { in: dayIds },
      },
    });

    for (const row of rows) {
      const own = this.toOwnParticipationOrNull(row);
      if (own !== null) {
        byDayId.set(row.dayId, own);
      }
    }

    return byDayId;
  }

  private toCoordinatorResponseStatus(
    status: ParticipationStatus | undefined
  ): VolunteerResponseStatus {
    if (status === 'confirmed') {
      return 'confirmed';
    }
    if (status === 'declined' || status === 'cancelled') {
      return 'declined';
    }
    return 'no_response';
  }

  private toOwnParticipation(row: PrismaDayParticipation): OwnDayParticipation {
    const own = this.toOwnParticipationOrNull(row);
    if (own === null) {
      throw new BadRequestException('distribution_days.invalid_participation');
    }
    return own;
  }

  private toOwnParticipationOrNull(
    row: PrismaDayParticipation
  ): OwnDayParticipation | null {
    if (row.status !== 'confirmed' && row.status !== 'declined') {
      return null;
    }

    return ownDayParticipationSchema.parse({
      id: row.id,
      cityId: row.cityId,
      dayId: row.dayId,
      volunteerId: row.volunteerId,
      status: row.status,
      respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
      cancelReason: row.cancelReason,
    });
  }

  private toDto(
    day: PrismaDistributionDay,
    includeInternal: boolean,
    myParticipation: OwnDayParticipation | null = null
  ): DistributionDayDto {
    const base = {
      id: day.id,
      cityId: day.cityId,
      date: formatDateOnly(day.date),
      startTime: formatTime(day.startTime),
      endTime: formatTime(day.endTime),
      notesForVolunteers: day.notesForVolunteers,
      addOns: day.addOns,
      status: day.status,
      publishedAt: day.publishedAt ? day.publishedAt.toISOString() : null,
      closedAt: day.closedAt ? day.closedAt.toISOString() : null,
    };

    if (includeInternal) {
      return distributionDayCoordinatorSchema.parse({
        ...base,
        internalNotes: day.internalNotes,
        createdById: day.createdById,
      });
    }

    return distributionDayVolunteerSchema.parse({
      ...base,
      myParticipation,
    });
  }
}

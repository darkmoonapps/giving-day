import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolves `dayId` → `cityId` onto the request params so AbilitiesGuard can
 * apply city-scoped 404 for cross-city coordinators on the ADR SSE path
 * (`GET /api/events/distribution-day/:dayId`), which has no city segment.
 *
 * Guards run before `ParseUUIDPipe`, so invalid `dayId` values must be rejected
 * here — otherwise Prisma/`@db.Uuid` throws and the client sees a 500.
 */
@Injectable()
export class DistributionDayCityGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      params?: { dayId?: string; cityId?: string };
    }>();
    const dayId = request.params?.dayId;
    if (typeof dayId !== 'string' || dayId.length === 0) {
      throw new NotFoundException('distribution_days.not_found');
    }
    if (!isUUID(dayId)) {
      throw new BadRequestException('Validation failed (uuid is expected)');
    }

    const day = await this.prisma.distributionDay.findFirst({
      where: { id: dayId },
      select: { id: true, cityId: true },
    });

    if (day === null) {
      throw new NotFoundException('distribution_days.not_found');
    }

    if (request.params === undefined) {
      request.params = { dayId, cityId: day.cityId };
    } else {
      request.params.cityId = day.cityId;
    }

    return true;
  }
}

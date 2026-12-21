import {
  Controller,
  Param,
  ParseUUIDPipe,
  Sse,
  UseGuards,
  type MessageEvent,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Observable } from 'rxjs';
import { RequireAbilities } from '../auth/decorators/require-abilities.decorator';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DistributionDayCityGuard } from './distribution-day-city.guard';
import { DistributionDayEventsService } from './distribution-day-events.service';

@ApiTags('events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, DistributionDayCityGuard, AbilitiesGuard)
@Controller('events')
export class EventsController {
  constructor(private readonly events: DistributionDayEventsService) {}

  @Sse('distribution-day/:dayId')
  @RequireAbilities({ action: 'read', subject: 'DayParticipation' })
  @ApiOperation({
    operationId: 'streamDistributionDayEvents',
    summary:
      'Subscribe to live coordinator dashboard updates for one distribution day (SSE)',
  })
  @ApiParam({ name: 'dayId', type: String, format: 'uuid' })
  @ApiProduces('text/event-stream')
  streamDistributionDay(
    @Param('dayId', ParseUUIDPipe) dayId: string
  ): Observable<MessageEvent> {
    // City scope: DistributionDayCityGuard sets params.cityId from the day;
    // AbilitiesGuard then returns 403 (wrong role) or 404 (cross-city).
    return this.events.stream(dayId);
  }
}

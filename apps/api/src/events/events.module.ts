import { Module } from '@nestjs/common';
import { AbilitiesModule } from '../abilities/abilities.module';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { DistributionDayCityGuard } from './distribution-day-city.guard';
import { DistributionDayEventsService } from './distribution-day-events.service';
import { EventsController } from './events.controller';

@Module({
  imports: [AbilitiesModule, AuthModule, PrismaModule],
  controllers: [EventsController],
  providers: [DistributionDayEventsService, DistributionDayCityGuard],
  exports: [DistributionDayEventsService],
})
export class EventsModule {}

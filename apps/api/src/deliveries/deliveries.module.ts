import { Module } from '@nestjs/common';
import { AbilitiesModule } from '../abilities/abilities.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { EventsModule } from '../events/events.module';
import { GeocodingModule } from '../geocoding/geocoding.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DeliveriesController } from './deliveries.controller';
import { DeliveriesService } from './deliveries.service';
import { VolunteerRouteController } from './volunteer-route.controller';
import { VolunteerRouteService } from './volunteer-route.service';

@Module({
  imports: [
    AbilitiesModule,
    AuthModule,
    GeocodingModule,
    AuditLogsModule,
    EventsModule,
    NotificationsModule,
  ],
  controllers: [DeliveriesController, VolunteerRouteController],
  providers: [DeliveriesService, VolunteerRouteService],
  exports: [DeliveriesService, VolunteerRouteService],
})
export class DeliveriesModule {}

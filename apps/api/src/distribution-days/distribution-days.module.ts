import { Module } from '@nestjs/common';
import { AbilitiesModule } from '../abilities/abilities.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { EventsModule } from '../events/events.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DistributionDaysController } from './distribution-days.controller';
import { DistributionDaysService } from './distribution-days.service';

@Module({
  imports: [
    AbilitiesModule,
    AuthModule,
    NotificationsModule,
    DeliveriesModule,
    EventsModule,
    AuditLogsModule,
  ],
  controllers: [DistributionDaysController],
  providers: [DistributionDaysService],
})
export class DistributionDaysModule {}

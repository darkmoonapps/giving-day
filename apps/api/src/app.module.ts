import { Module } from '@nestjs/common';
import { SentryModule } from '@sentry/nestjs/setup';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CitiesModule } from './cities/cities.module';
import { DeliveriesModule } from './deliveries/deliveries.module';
import { DistributionDaysModule } from './distribution-days/distribution-days.module';
import { ElderChangeRequestsModule } from './elder-change-requests/elder-change-requests.module';
import { EldersModule } from './elders/elders.module';
import { EventsModule } from './events/events.module';
import { JobsModule } from './jobs/jobs.module';
import { MatchesModule } from './matches/matches.module';
import { MessageTemplatesModule } from './message-templates/message-templates.module';
import { NotificationLogsModule } from './notification-logs/notification-logs.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    SentryModule.forRoot(),
    PrismaModule,
    HealthModule,
    AuthModule,
    CitiesModule,
    NotificationsModule,
    NotificationLogsModule,
    JobsModule,
    MessageTemplatesModule,
    EventsModule,
    DistributionDaysModule,
    DeliveriesModule,
    EldersModule,
    ElderChangeRequestsModule,
    MatchesModule,
    AuditLogsModule,
  ],
})
export class AppModule {}

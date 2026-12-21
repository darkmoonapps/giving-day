import { Module } from '@nestjs/common';
import { AbilitiesModule } from '../abilities/abilities.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CitiesController } from './cities.controller';
import { CitiesService } from './cities.service';
import { JoinController } from './join.controller';

@Module({
  imports: [AbilitiesModule, AuthModule, AuditLogsModule, NotificationsModule],
  controllers: [CitiesController, JoinController],
  providers: [CitiesService],
})
export class CitiesModule {}

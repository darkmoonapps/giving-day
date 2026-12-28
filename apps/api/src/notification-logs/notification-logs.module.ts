import { Module } from '@nestjs/common';
import { AbilitiesModule } from '../abilities/abilities.module';
import { NotificationLogsController } from './notification-logs.controller';
import { NotificationLogsService } from './notification-logs.service';

@Module({
  imports: [AbilitiesModule],
  controllers: [NotificationLogsController],
  providers: [NotificationLogsService],
  exports: [NotificationLogsService],
})
export class NotificationLogsModule {}

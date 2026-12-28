import { Module } from '@nestjs/common';
import { AbilitiesModule } from '../abilities/abilities.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { EldersController } from './elders.controller';
import { EldersService } from './elders.service';

@Module({
  imports: [AbilitiesModule, AuditLogsModule],
  controllers: [EldersController],
  providers: [EldersService],
})
export class EldersModule {}

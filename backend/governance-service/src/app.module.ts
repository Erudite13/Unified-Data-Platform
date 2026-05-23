import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { GovernanceModule } from './governance/governance.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, GovernanceModule],
  controllers: [HealthController],
})
export class AppModule {}

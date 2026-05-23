import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { ConnectorsModule } from './connectors/connectors.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, ConnectorsModule],
  controllers: [HealthController],
})
export class AppModule {}

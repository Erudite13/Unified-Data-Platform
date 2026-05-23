import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, IngestionModule],
  controllers: [HealthController],
})
export class AppModule {}

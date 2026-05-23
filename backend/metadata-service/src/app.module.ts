import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { DatasetsModule } from './datasets/datasets.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, DatasetsModule],
  controllers: [HealthController],
})
export class AppModule {}

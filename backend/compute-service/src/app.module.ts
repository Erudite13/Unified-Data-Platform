import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { ComputeModule } from './compute/compute.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, ComputeModule],
  controllers: [HealthController],
})
export class AppModule {}

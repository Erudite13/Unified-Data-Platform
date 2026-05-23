import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { FlowsModule } from './flows/flows.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, FlowsModule],
  controllers: [HealthController],
})
export class AppModule {}

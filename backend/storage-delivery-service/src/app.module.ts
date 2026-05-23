import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { DeliveryModule } from './delivery/delivery.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, DeliveryModule],
  controllers: [HealthController],
})
export class AppModule {}

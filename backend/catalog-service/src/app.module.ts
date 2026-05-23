import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { CatalogModule } from './catalog/catalog.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, CatalogModule],
  controllers: [HealthController],
})
export class AppModule {}

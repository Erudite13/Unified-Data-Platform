import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { NotebooksModule } from './notebooks/notebooks.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, NotebooksModule],
  controllers: [HealthController],
})
export class AppModule {}

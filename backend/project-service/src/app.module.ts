import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { ProjectsModule } from './projects/projects.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, ProjectsModule],
  controllers: [HealthController],
})
export class AppModule {}

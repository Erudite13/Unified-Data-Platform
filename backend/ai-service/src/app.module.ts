import { Module } from '@nestjs/common';
import { ProviderModule } from './provider/provider.module';
import { SqlController } from './sql/sql.controller';
import { PythonController } from './python/python.controller';
import { InsightsController } from './insights/insights.controller';
import { PipelineController } from './pipeline/pipeline.controller';
import { HealthController } from './health/health.controller';

@Module({
  imports: [ProviderModule],
  controllers: [SqlController, PythonController, InsightsController, PipelineController, HealthController],
})
export class AppModule {}

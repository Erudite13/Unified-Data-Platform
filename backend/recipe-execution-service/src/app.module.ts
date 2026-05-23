import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { RecipeModule } from './recipe/recipe.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, RecipeModule],
  controllers: [HealthController],
})
export class AppModule {}

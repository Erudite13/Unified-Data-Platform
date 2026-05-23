import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { RecipeController } from './recipe.controller';
import { RecipeService } from './recipe.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [RecipeController],
  providers: [RecipeService, JwtStrategy],
})
export class RecipeModule {}

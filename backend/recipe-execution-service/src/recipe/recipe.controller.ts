import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { RecipeService } from './recipe.service';
import { ExecuteRecipeDto } from './dto/execute-recipe.dto';
import { ok } from '@udp/sdk';

@ApiTags('recipes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('recipes')
export class RecipeController {
  constructor(private readonly svc: RecipeService) {}

  @Post('execute')
  @ApiOperation({ summary: 'Execute a recipe (SQL inline or Python/PySpark via Spark)' })
  async execute(@Request() req: any, @Body() dto: ExecuteRecipeDto) {
    return ok(await this.svc.execute(req.user.orgId, dto));
  }
}

import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { DatasetsService } from './datasets.service';
import { CreateDatasetDto, UpdateDatasetDto } from './dto/create-dataset.dto';
import { ok } from '@udp/sdk';

@ApiTags('datasets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('datasets')
export class DatasetsController {
  constructor(private readonly svc: DatasetsService) {}

  @Get()
  async list(@Request() req: any, @Query('projectId') projectId?: string) {
    return ok(await this.svc.list(req.user.orgId, projectId));
  }

  @Get(':id')
  async get(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.get(req.user.orgId, id));
  }

  @Post()
  async create(@Request() req: any, @Body() dto: CreateDatasetDto) {
    return ok(await this.svc.create(req.user.orgId, dto));
  }

  @Patch(':id')
  async update(@Request() req: any, @Param('id') id: string, @Body() dto: UpdateDatasetDto) {
    return ok(await this.svc.update(req.user.orgId, id, dto));
  }

  @Delete(':id')
  async remove(@Request() req: any, @Param('id') id: string) {
    await this.svc.delete(req.user.orgId, id);
    return ok({ deleted: true });
  }

  @Post(':id/lineage')
  @ApiOperation({ summary: 'Add a lineage edge from this dataset to another' })
  async addLineage(
    @Request() req: any,
    @Param('id') sourceId: string,
    @Body() body: { targetId: string; edgeType: string; recipeId?: string },
  ) {
    return ok(await this.svc.addLineageEdge(req.user.orgId, sourceId, body.targetId, body.edgeType, body.recipeId));
  }

  @Get(':id/lineage')
  @ApiOperation({ summary: 'Get upstream and downstream lineage for a dataset' })
  async getLineage(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.getLineage(req.user.orgId, id));
  }
}

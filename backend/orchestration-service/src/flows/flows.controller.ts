import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { FlowsService } from './flows.service';
import { CreateFlowDto, UpdateFlowDto } from './dto/flow.dto';
import { ok } from '@udp/sdk';

@ApiTags('flows')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('flows')
export class FlowsController {
  constructor(private readonly svc: FlowsService) {}

  @Get()
  async list(@Request() req: any, @Query('projectId') projectId?: string) {
    return ok(await this.svc.list(req.user.orgId, projectId));
  }

  @Get(':id')
  async get(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.get(req.user.orgId, id));
  }

  @Post()
  async create(@Request() req: any, @Body() dto: CreateFlowDto) {
    return ok(await this.svc.create(req.user.orgId, req.user.sub, dto));
  }

  @Patch(':id')
  async update(@Request() req: any, @Param('id') id: string, @Body() dto: UpdateFlowDto) {
    return ok(await this.svc.update(req.user.orgId, id, dto));
  }

  @Delete(':id')
  async remove(@Request() req: any, @Param('id') id: string) {
    await this.svc.delete(req.user.orgId, id);
    return ok({ deleted: true });
  }

  @Post(':id/run')
  @ApiOperation({ summary: 'Trigger a new flow run' })
  async run(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.triggerRun(req.user.orgId, id, req.user.sub));
  }

  @Get(':id/runs')
  async listRuns(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.listRuns(req.user.orgId, id));
  }

  @Get(':flowId/runs/:runId')
  async getRun(@Request() req: any, @Param('runId') runId: string) {
    return ok(await this.svc.getRun(req.user.orgId, runId));
  }

  @Patch(':flowId/runs/:runId/status')
  @ApiOperation({ summary: 'Update run status (called by workers)' })
  async updateRunStatus(
    @Request() req: any,
    @Param('runId') runId: string,
    @Body() body: { status: 'running' | 'succeeded' | 'failed' | 'cancelled'; log?: Record<string, unknown> },
  ) {
    return ok(await this.svc.updateRunStatus(req.user.orgId, runId, body.status, body.log));
  }
}

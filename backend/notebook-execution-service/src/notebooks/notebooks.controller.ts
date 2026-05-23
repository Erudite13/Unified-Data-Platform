import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { NotebooksService } from './notebooks.service';
import { CreateNotebookDto, UpdateNotebookDto, ExecuteCellDto } from './dto/notebook.dto';
import { ok } from '@udp/sdk';

@ApiTags('notebooks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notebooks')
export class NotebooksController {
  constructor(private readonly svc: NotebooksService) {}

  @Get()
  async list(@Request() req: any, @Query('projectId') projectId?: string) {
    return ok(await this.svc.list(req.user.orgId, projectId));
  }

  @Get(':id')
  async get(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.get(req.user.orgId, id));
  }

  @Post()
  async create(@Request() req: any, @Body() dto: CreateNotebookDto) {
    return ok(await this.svc.create(req.user.orgId, req.user.sub, dto));
  }

  @Patch(':id')
  async update(@Request() req: any, @Param('id') id: string, @Body() dto: UpdateNotebookDto) {
    return ok(await this.svc.update(req.user.orgId, id, dto));
  }

  @Delete(':id')
  async remove(@Request() req: any, @Param('id') id: string) {
    await this.svc.delete(req.user.orgId, id);
    return ok({ deleted: true });
  }

  @Post(':id/execute')
  @ApiOperation({ summary: 'Execute a single cell via Jupyter Kernel Gateway' })
  async executeCell(@Request() req: any, @Param('id') id: string, @Body() dto: ExecuteCellDto) {
    return ok(await this.svc.executeCell(req.user.orgId, id, dto));
  }
}

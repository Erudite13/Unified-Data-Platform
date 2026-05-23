import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ok } from '@udp/sdk';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly svc: ProjectsService) {}

  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @Get()
  async list(@Req() req: any, @Query('page') page = 1, @Query('limit') limit = 20) {
    return ok(await this.svc.list(req.user.orgId, Number(page), Number(limit)));
  }

  @Get(':id')
  async get(@Req() req: any, @Param('id') id: string) {
    return ok(await this.svc.get(req.user.orgId, id));
  }

  @Post()
  async create(@Req() req: any, @Body() dto: CreateProjectDto) {
    return ok(await this.svc.create(req.user.orgId, req.user.sub, dto));
  }

  @Delete(':id')
  async archive(@Req() req: any, @Param('id') id: string) {
    await this.svc.archive(req.user.orgId, req.user.sub, id);
    return ok({ archived: true });
  }

  @Post(':id/members')
  async addMember(@Req() req: any, @Param('id') id: string, @Body() dto: AddMemberDto) {
    await this.svc.addMember(req.user.orgId, id, dto);
    return ok({ added: true });
  }

  @Delete(':id/members/:userId')
  async removeMember(@Param('id') id: string, @Param('userId') userId: string) {
    await this.svc.removeMember(id, userId);
    return ok({ removed: true });
  }
}

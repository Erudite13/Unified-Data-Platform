import { Controller, Get, Post, Delete, Param, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { ConnectorsService } from './connectors.service';
import { CreateConnectorDto } from './dto/create-connector.dto';
import { ok } from '@udp/sdk';

@ApiTags('connectors')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('connectors')
export class ConnectorsController {
  constructor(private readonly svc: ConnectorsService) {}

  @Get()
  @ApiOperation({ summary: 'List connectors for org' })
  async list(@Request() req: any) {
    return ok(await this.svc.list(req.user.orgId));
  }

  @Get(':id')
  async get(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.get(req.user.orgId, id));
  }

  @Post()
  async create(@Request() req: any, @Body() dto: CreateConnectorDto) {
    return ok(await this.svc.create(req.user.orgId, dto));
  }

  @Delete(':id')
  async remove(@Request() req: any, @Param('id') id: string) {
    await this.svc.delete(req.user.orgId, id);
    return ok({ deleted: true });
  }

  @Post(':id/test')
  @ApiOperation({ summary: 'Test connectivity for a saved connector' })
  async test(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.test(req.user.orgId, id));
  }

  @Get(':id/browse')
  @ApiOperation({ summary: 'Browse tables/files accessible via connector' })
  async browse(@Request() req: any, @Param('id') id: string) {
    return ok(await this.svc.browse(req.user.orgId, id));
  }
}

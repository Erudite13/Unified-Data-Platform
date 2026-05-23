import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, Request, Headers } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { IsString, IsObject, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { PoliciesService } from '../policies/policies.service';
import { AuditService, WriteAuditDto } from '../audit/audit.service';
import { LineageService } from '../lineage/lineage.service';
import { ok } from '@udp/sdk';

class CreatePolicyDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty() @IsString() policyType: string;
  @ApiProperty() @IsObject() rulesJson: Record<string, unknown>;
}

class TogglePolicyDto {
  @ApiProperty() @IsBoolean() enabled: boolean;
}

@ApiTags('governance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('governance')
export class GovernanceController {
  constructor(
    private readonly policies: PoliciesService,
    private readonly audit: AuditService,
    private readonly lineage: LineageService,
  ) {}

  // Policies
  @Get('policies')
  async listPolicies(@Request() req: any) {
    return ok(await this.policies.list(req.user.orgId));
  }

  @Get('policies/:id')
  async getPolicy(@Request() req: any, @Param('id') id: string) {
    return ok(await this.policies.get(req.user.orgId, id));
  }

  @Post('policies')
  async createPolicy(@Request() req: any, @Body() dto: CreatePolicyDto) {
    return ok(await this.policies.create(req.user.orgId, req.user.sub, dto));
  }

  @Patch('policies/:id/toggle')
  async togglePolicy(@Request() req: any, @Param('id') id: string, @Body() dto: TogglePolicyDto) {
    return ok(await this.policies.toggle(req.user.orgId, id, dto.enabled));
  }

  @Delete('policies/:id')
  async deletePolicy(@Request() req: any, @Param('id') id: string) {
    await this.policies.delete(req.user.orgId, id);
    return ok({ deleted: true });
  }

  // Audit log
  @Get('audit')
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  @ApiQuery({ name: 'action', required: false })
  @ApiQuery({ name: 'resourceType', required: false })
  async queryAudit(
    @Request() req: any,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('action') action?: string,
    @Query('resourceType') resourceType?: string,
  ) {
    return ok(await this.audit.query(req.user.orgId, {
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
      action,
      resourceType,
    }));
  }

  @Post('audit')
  @ApiOperation({ summary: 'Write an audit log entry (called by internal services)' })
  async writeAudit(@Body() dto: WriteAuditDto) {
    await this.audit.write(dto);
    return ok({ written: true });
  }

  // Lineage graph
  @Get('lineage')
  @ApiQuery({ name: 'datasetId', required: false })
  async getLineage(@Request() req: any, @Query('datasetId') datasetId?: string) {
    return ok(await this.lineage.getGraph(req.user.orgId, datasetId));
  }
}

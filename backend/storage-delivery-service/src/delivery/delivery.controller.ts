import { Controller, Post, Get, Param, Body, UseGuards, Request, Headers } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { DeliveryService } from './delivery.service';
import { ok } from '@udp/sdk';

class PromoteDto {
  @ApiProperty() @IsUUID() projectId: string;
  @ApiProperty({ enum: ['silver', 'gold'] }) @IsIn(['silver', 'gold']) targetLayer: 'silver' | 'gold';
}

@ApiTags('storage')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('storage')
export class DeliveryController {
  constructor(private readonly svc: DeliveryService) {}

  @Post('datasets/:datasetId/promote')
  @ApiOperation({ summary: 'Trigger Delta Lake layer promotion (Bronze→Silver or Silver→Gold)' })
  async promote(
    @Request() req: any,
    @Headers('authorization') auth: string,
    @Param('datasetId') datasetId: string,
    @Body() dto: PromoteDto,
  ) {
    return ok(await this.svc.promoteDataset(req.user.orgId, dto.projectId, datasetId, dto.targetLayer, auth));
  }

  @Get('datasets/:datasetId/download-url')
  @ApiOperation({ summary: 'Get a presigned MinIO download URL (1h expiry)' })
  async downloadUrl(@Request() req: any, @Param('datasetId') datasetId: string) {
    return ok({ url: await this.svc.presignDownload(req.user.orgId, datasetId) });
  }

  @Post('datasets/:datasetId/sync-clickhouse')
  @ApiOperation({ summary: 'Request ClickHouse sync for a Gold dataset' })
  async syncClickHouse(
    @Request() req: any,
    @Param('datasetId') datasetId: string,
    @Body() body: { projectId: string },
  ) {
    return ok(await this.svc.syncToClickHouse(req.user.orgId, body.projectId, datasetId));
  }
}

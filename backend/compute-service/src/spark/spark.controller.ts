import { Controller, Post, Get, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { SparkService, SparkJobType } from './spark.service';
import { ok } from '@udp/sdk';

class SubmitJobDto {
  @ApiProperty() @IsUUID() projectId: string;
  @ApiProperty() @IsUUID() datasetId: string;
  @ApiProperty({ enum: ['ingest_to_bronze', 'bronze_to_silver', 'silver_to_gold'] })
  @IsIn(['ingest_to_bronze', 'bronze_to_silver', 'silver_to_gold'])
  jobType: SparkJobType;
}

@ApiTags('compute/spark')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('compute/spark')
export class SparkController {
  constructor(private readonly svc: SparkService) {}

  @Post('submit')
  @ApiOperation({ summary: 'Submit a Spark Delta Lake job' })
  async submit(@Request() req: any, @Body() dto: SubmitJobDto) {
    return ok(await this.svc.submitJob(req.user.orgId, dto.projectId, dto.datasetId, dto.jobType));
  }

  @Get('jobs/:jobId')
  @ApiOperation({ summary: 'Poll Spark job status' })
  async status(@Param('jobId') jobId: string) {
    const status = await this.svc.getJobStatus(jobId);
    return ok(status ?? { error: 'Job not found' });
  }
}

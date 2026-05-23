import {
  Controller,
  Post,
  Get,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Request,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { IngestionService } from './ingestion.service';
import { UploadQueryDto } from './dto/upload.dto';
import { ok } from '@udp/sdk';
import { memoryStorage } from 'multer';

@ApiTags('ingestion')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ingestion')
export class IngestionController {
  constructor(private readonly svc: IngestionService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload a file to Bronze MinIO bucket' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' }, projectId: { type: 'string' }, datasetName: { type: 'string' } } } })
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 500 * 1024 * 1024 } }))
  async upload(
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
    @Query() query: UploadQueryDto,
  ) {
    if (!query.projectId) throw new BadRequestException('projectId is required');
    return ok(await this.svc.uploadFile(req.user.orgId, query.projectId, file, query.datasetName));
  }

  @Get('datasets')
  @ApiOperation({ summary: 'List datasets for org (optionally filtered by project)' })
  async list(@Request() req: any, @Query('projectId') projectId?: string) {
    return ok(await this.svc.listDatasets(req.user.orgId, projectId));
  }
}

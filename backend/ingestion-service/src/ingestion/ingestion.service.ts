import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { EventBus, log } from '@udp/sdk';
import { PG_POOL } from '../db/db.module';
import { MinioService } from '../storage/minio.service';

@Injectable()
export class IngestionService {
  private readonly bus: EventBus;

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly minio: MinioService,
  ) {
    const rabbitUrl = process.env.RABBITMQ_URL ?? 'amqp://udp:udp@rabbitmq:5672';
    this.bus = new EventBus(rabbitUrl, 'ingestion-service');
  }

  async uploadFile(
    orgId: string,
    projectId: string,
    file: Express.Multer.File,
    datasetName?: string,
  ) {
    if (!file) throw new BadRequestException('No file provided');

    const datasetId = randomUUID();
    const name = datasetName ?? file.originalname.replace(/\.[^.]+$/, '');
    const ext = file.originalname.split('.').pop() ?? 'bin';
    const contentType = file.mimetype || 'application/octet-stream';

    // Upload raw file to MinIO Bronze
    const storagePath = await this.minio.uploadRaw(
      orgId,
      projectId,
      datasetId,
      file.originalname,
      file.buffer,
      contentType,
    );

    // Register dataset in PostgreSQL
    await this.pool.query(
      `INSERT INTO datasets
         (id, org_id, project_id, name, lifecycle, storage_path, storage_layer, version)
       VALUES ($1,$2,$3,$4,'registered',$5,'bronze',1)`,
      [datasetId, orgId, projectId, name, storagePath],
    );

    // Publish dataset.ingested event
    await this.bus.publish('dataset.ingested', {
      correlationId: randomUUID(),
      tenantId: orgId,
      projectId,
      datasetId,
      jobId: randomUUID(),
      payload: {
        datasetId,
        fileName: file.originalname,
        storagePath,
        sizeBytes: file.size,
        status: 'ingested',
      },
      error: null,
    });

    log('ingestion-service', 'info', 'file_uploaded', {
      datasetId,
      orgId,
      projectId,
      name,
      sizeBytes: file.size,
    });

    return { datasetId, name, storagePath, sizeBytes: file.size };
  }

  async listDatasets(orgId: string, projectId?: string) {
    const query = projectId
      ? `SELECT id, name, lifecycle, storage_layer, row_count, version, created_at
         FROM datasets WHERE org_id=$1 AND project_id=$2 ORDER BY created_at DESC`
      : `SELECT id, name, lifecycle, storage_layer, row_count, version, created_at
         FROM datasets WHERE org_id=$1 ORDER BY created_at DESC`;
    const params = projectId ? [orgId, projectId] : [orgId];
    const { rows } = await this.pool.query(query, params);
    return rows;
  }
}

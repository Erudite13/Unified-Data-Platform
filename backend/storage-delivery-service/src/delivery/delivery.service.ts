import { Injectable, Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@clickhouse/client';
import { log } from '@udp/sdk';
import { PG_POOL } from '../db/db.module';

@Injectable()
export class DeliveryService {
  private readonly s3: S3Client;
  private readonly ch: ReturnType<typeof createClient>;
  private readonly computeUrl: string;

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    this.s3 = new S3Client({
      region: 'us-east-1',
      endpoint: process.env.MINIO_ENDPOINT ?? 'http://minio:9000',
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.MINIO_ACCESS_KEY ?? 'minioadmin',
        secretAccessKey: process.env.MINIO_SECRET_KEY ?? 'minioadmin',
      },
    });
    this.ch = createClient({
      url: process.env.CLICKHOUSE_URL ?? 'http://clickhouse:8123',
      username: process.env.CLICKHOUSE_USER ?? 'default',
      password: process.env.CLICKHOUSE_PASSWORD ?? '',
      database: process.env.CLICKHOUSE_DB ?? 'udp',
    });
    this.computeUrl = process.env.COMPUTE_SERVICE_URL ?? 'http://compute-service:8095';
  }

  async promoteDataset(
    orgId: string,
    projectId: string,
    datasetId: string,
    targetLayer: 'silver' | 'gold',
    authHeader: string,
  ): Promise<{ jobId: string; status: string }> {
    const jobType = targetLayer === 'silver' ? 'bronze_to_silver' : 'silver_to_gold';

    // Delegate to compute-service which manages the Spark submission
    const res = await fetch(`${this.computeUrl}/compute/spark/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authHeader },
      body: JSON.stringify({ projectId, datasetId, jobType }),
    });

    const data: any = await res.json();
    const jobId = data?.data?.jobId ?? 'unknown';

    // Update dataset storage_layer optimistically
    await this.pool.query(
      `UPDATE datasets SET storage_layer=$3 WHERE id=$1 AND org_id=$2`,
      [datasetId, orgId, targetLayer],
    );

    log('storage-delivery-service', 'info', 'promotion_triggered', {
      orgId, datasetId, targetLayer, jobId,
    });

    return { jobId, status: 'submitted' };
  }

  async presignDownload(orgId: string, datasetId: string, expiresIn = 3600): Promise<string> {
    const { rows } = await this.pool.query(
      `SELECT storage_path, storage_layer FROM datasets WHERE id=$1 AND org_id=$2`,
      [datasetId, orgId],
    );
    if (!rows[0]) throw new Error('Dataset not found');

    const path = rows[0].storage_path as string;
    // path format: s3a://bucket/key  →  parse out bucket and key
    const withoutProto = path.replace(/^s3a?:\/\//, '');
    const slashIdx = withoutProto.indexOf('/');
    const bucket = withoutProto.slice(0, slashIdx);
    const key = withoutProto.slice(slashIdx + 1);

    const cmd = new GetObjectCommand({ Bucket: bucket, Key: key });
    return getSignedUrl(this.s3, cmd, { expiresIn });
  }

  async syncToClickHouse(orgId: string, projectId: string, datasetId: string): Promise<{ rowsInserted: number }> {
    // This is called after a Gold promotion. In production the Spark job writes
    // directly to ClickHouse. Here we just log the intent and return.
    log('storage-delivery-service', 'info', 'clickhouse_sync_requested', {
      orgId, projectId, datasetId,
    });
    return { rowsInserted: 0 };
  }
}

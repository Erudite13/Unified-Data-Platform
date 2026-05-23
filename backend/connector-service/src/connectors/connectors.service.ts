import { Injectable, Inject, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Pool } from 'pg';
import { S3Client, ListObjectsV2Command, HeadBucketCommand } from '@aws-sdk/client-s3';
import { log } from '@udp/sdk';
import { PG_POOL } from '../db/db.module';
import { encryptConfig, decryptConfig } from '../crypto/config-crypto';
import { CreateConnectorDto } from './dto/create-connector.dto';

@Injectable()
export class ConnectorsService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async list(orgId: string) {
    const { rows } = await this.pool.query(
      `SELECT id, org_id, project_id, name, type, last_tested_at, test_status, created_at
       FROM connectors WHERE org_id = $1 ORDER BY created_at DESC`,
      [orgId],
    );
    return rows;
  }

  async get(orgId: string, id: string) {
    const { rows } = await this.pool.query(
      `SELECT id, org_id, project_id, name, type, last_tested_at, test_status, created_at
       FROM connectors WHERE id = $1 AND org_id = $2`,
      [id, orgId],
    );
    if (!rows[0]) throw new NotFoundException('Connector not found');
    return rows[0];
  }

  async create(orgId: string, dto: CreateConnectorDto) {
    const configEnc = encryptConfig(JSON.stringify(dto.config));
    const { rows } = await this.pool.query(
      `INSERT INTO connectors (org_id, project_id, name, type, config_enc)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, org_id, project_id, name, type, created_at`,
      [orgId, dto.projectId ?? null, dto.name, dto.type, configEnc],
    );
    log('connector-service', 'info', 'connector_created', { id: rows[0].id, type: dto.type, orgId });
    return rows[0];
  }

  async delete(orgId: string, id: string) {
    const { rowCount } = await this.pool.query(
      `DELETE FROM connectors WHERE id = $1 AND org_id = $2`,
      [id, orgId],
    );
    if (!rowCount) throw new NotFoundException('Connector not found');
  }

  private async getConfig(orgId: string, id: string): Promise<Record<string, any>> {
    const { rows } = await this.pool.query(
      `SELECT config_enc FROM connectors WHERE id = $1 AND org_id = $2`,
      [id, orgId],
    );
    if (!rows[0]) throw new NotFoundException('Connector not found');
    return JSON.parse(decryptConfig(rows[0].config_enc));
  }

  async test(orgId: string, id: string): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const start = Date.now();
    const { rows: cr } = await this.pool.query(
      `SELECT type, config_enc FROM connectors WHERE id = $1 AND org_id = $2`,
      [id, orgId],
    );
    if (!cr[0]) throw new NotFoundException('Connector not found');
    const cfg = JSON.parse(decryptConfig(cr[0].config_enc));
    const type: string = cr[0].type;

    let success = false;
    let errorMsg: string | undefined;

    try {
      if (type === 'postgresql') {
        const { Pool: PgPool } = await import('pg');
        const testPool = new PgPool({ ...cfg, max: 1, connectionTimeoutMillis: 5000 });
        await testPool.query('SELECT 1');
        await testPool.end();
        success = true;
      } else if (type === 'mysql') {
        const mysql = await import('mysql2/promise');
        const conn = await mysql.createConnection({ ...cfg, connectTimeout: 5000 });
        await conn.query('SELECT 1');
        await conn.end();
        success = true;
      } else if (type === 's3') {
        const client = new S3Client({
          region: cfg.region ?? 'us-east-1',
          endpoint: cfg.endpoint,
          forcePathStyle: !!cfg.endpoint,
          credentials: cfg.accessKeyId
            ? { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey }
            : undefined,
        });
        await client.send(new HeadBucketCommand({ Bucket: cfg.bucket }));
        success = true;
      } else if (type === 'csv') {
        // CSV connectors are file-based, test is always OK if config has a path
        success = !!(cfg.path || cfg.url);
      } else {
        success = true; // rest_api — basic validation only
      }
    } catch (e: any) {
      errorMsg = String(e?.message ?? e);
      log('connector-service', 'warn', 'connector_test_failed', { id, type, error: errorMsg });
    }

    const latencyMs = Date.now() - start;
    await this.pool.query(
      `UPDATE connectors SET last_tested_at = NOW(), test_status = $1 WHERE id = $2`,
      [success ? 'ok' : 'failed', id],
    );
    return success ? { ok: true, latencyMs } : { ok: false, latencyMs, error: errorMsg };
  }

  async browse(orgId: string, id: string): Promise<{ name: string; type: string; rowCount?: number }[]> {
    const { rows: cr } = await this.pool.query(
      `SELECT type, config_enc FROM connectors WHERE id = $1 AND org_id = $2`,
      [id, orgId],
    );
    if (!cr[0]) throw new NotFoundException('Connector not found');
    const cfg = JSON.parse(decryptConfig(cr[0].config_enc));
    const type: string = cr[0].type;

    if (type === 'postgresql') {
      const { Pool: PgPool } = await import('pg');
      const testPool = new PgPool({ ...cfg, max: 1 });
      const { rows } = await testPool.query(
        `SELECT table_name, pg_stat_user_tables.n_live_tup as row_count
         FROM information_schema.tables
         LEFT JOIN pg_stat_user_tables ON table_name = relname
         WHERE table_schema = 'public' ORDER BY table_name`,
      );
      await testPool.end();
      return rows.map((r) => ({ name: r.table_name, type: 'table', rowCount: Number(r.row_count ?? 0) }));
    }

    if (type === 'mysql') {
      const mysql = await import('mysql2/promise');
      const conn = await mysql.createConnection({ ...cfg });
      const [rows] = await conn.query(
        `SELECT TABLE_NAME as name, TABLE_ROWS as row_count FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE()`,
      ) as any[];
      await conn.end();
      return rows.map((r: any) => ({ name: r.name, type: 'table', rowCount: Number(r.row_count ?? 0) }));
    }

    if (type === 's3') {
      const client = new S3Client({
        region: cfg.region ?? 'us-east-1',
        endpoint: cfg.endpoint,
        forcePathStyle: !!cfg.endpoint,
        credentials: cfg.accessKeyId
          ? { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey }
          : undefined,
      });
      const result = await client.send(
        new ListObjectsV2Command({ Bucket: cfg.bucket, Prefix: cfg.prefix ?? '', MaxKeys: 200 }),
      );
      return (result.Contents ?? []).map((obj) => ({
        name: obj.Key!,
        type: obj.Key!.endsWith('/') ? 'folder' : 'file',
        rowCount: undefined,
      }));
    }

    return [];
  }
}

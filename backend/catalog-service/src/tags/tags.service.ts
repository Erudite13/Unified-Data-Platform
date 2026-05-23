import { Injectable, Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../db/db.module';

@Injectable()
export class TagsService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async listTags(orgId: string, datasetId: string) {
    const { rows } = await this.pool.query(
      `SELECT id, tag, classification, added_by, created_at
       FROM catalog_tags WHERE org_id=$1 AND dataset_id=$2 ORDER BY created_at`,
      [orgId, datasetId],
    );
    return rows;
  }

  async addTag(orgId: string, datasetId: string, userId: string, tag: string, classification?: string) {
    const { rows } = await this.pool.query(
      `INSERT INTO catalog_tags (org_id, dataset_id, tag, classification, added_by)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (dataset_id, tag) DO UPDATE SET classification=EXCLUDED.classification
       RETURNING *`,
      [orgId, datasetId, tag, classification ?? 'INTERNAL', userId],
    );
    return rows[0];
  }

  async removeTag(orgId: string, datasetId: string, tag: string) {
    await this.pool.query(
      `DELETE FROM catalog_tags WHERE org_id=$1 AND dataset_id=$2 AND tag=$3`,
      [orgId, datasetId, tag],
    );
  }

  async classifyPii(orgId: string, datasetId: string, userId: string, columns: string[]) {
    const results = [];
    for (const col of columns) {
      const { rows } = await this.pool.query(
        `INSERT INTO catalog_tags (org_id, dataset_id, tag, classification, added_by)
         VALUES ($1,$2,$3,'PII',$4)
         ON CONFLICT (dataset_id, tag) DO UPDATE SET classification='PII'
         RETURNING *`,
        [orgId, datasetId, col, userId],
      );
      results.push(rows[0]);
    }
    return results;
  }
}

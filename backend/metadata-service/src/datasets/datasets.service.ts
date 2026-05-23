import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../db/db.module';
import { CreateDatasetDto, UpdateDatasetDto } from './dto/create-dataset.dto';
import { log } from '@udp/sdk';

@Injectable()
export class DatasetsService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async list(orgId: string, projectId?: string) {
    const q = projectId
      ? `SELECT id, org_id, project_id, name, lifecycle, schema_json, storage_path, storage_layer,
                row_count, version, parent_id, created_at
         FROM datasets WHERE org_id=$1 AND project_id=$2 ORDER BY created_at DESC`
      : `SELECT id, org_id, project_id, name, lifecycle, schema_json, storage_path, storage_layer,
                row_count, version, parent_id, created_at
         FROM datasets WHERE org_id=$1 ORDER BY created_at DESC`;
    const { rows } = await this.pool.query(q, projectId ? [orgId, projectId] : [orgId]);
    return rows;
  }

  async get(orgId: string, id: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM datasets WHERE id=$1 AND org_id=$2`,
      [id, orgId],
    );
    if (!rows[0]) throw new NotFoundException('Dataset not found');
    return rows[0];
  }

  async create(orgId: string, dto: CreateDatasetDto) {
    const { rows } = await this.pool.query(
      `INSERT INTO datasets (org_id, project_id, name, schema_json, storage_path, storage_layer, parent_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [
        orgId,
        dto.projectId,
        dto.name,
        JSON.stringify(dto.schemaJson ?? {}),
        dto.storagePath ?? null,
        dto.storageLayer ?? 'bronze',
        dto.parentId ?? null,
      ],
    );
    log('metadata-service', 'info', 'dataset_created', { id: rows[0].id, orgId });
    return rows[0];
  }

  async update(orgId: string, id: string, dto: UpdateDatasetDto) {
    const current = await this.get(orgId, id);
    const { rows } = await this.pool.query(
      `UPDATE datasets SET
         schema_json   = COALESCE($3, schema_json),
         storage_path  = COALESCE($4, storage_path),
         storage_layer = COALESCE($5, storage_layer),
         lifecycle     = COALESCE($6, lifecycle),
         row_count     = COALESCE($7, row_count),
         version       = version + CASE WHEN $5 IS NOT NULL AND $5 != storage_layer THEN 1 ELSE 0 END
       WHERE id=$1 AND org_id=$2
       RETURNING *`,
      [
        id,
        orgId,
        dto.schemaJson ? JSON.stringify(dto.schemaJson) : null,
        dto.storagePath ?? null,
        dto.storageLayer ?? null,
        dto.lifecycle ?? null,
        dto.rowCount ?? null,
      ],
    );
    return rows[0];
  }

  async delete(orgId: string, id: string) {
    const { rowCount } = await this.pool.query(
      `DELETE FROM datasets WHERE id=$1 AND org_id=$2`,
      [id, orgId],
    );
    if (!rowCount) throw new NotFoundException('Dataset not found');
  }

  // Lineage
  async addLineageEdge(orgId: string, sourceId: string, targetId: string, edgeType: string, recipeId?: string) {
    const { rows } = await this.pool.query(
      `INSERT INTO lineage_edges (org_id, source_id, target_id, edge_type, recipe_id)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (source_id, target_id, edge_type) DO UPDATE SET recipe_id=EXCLUDED.recipe_id
       RETURNING *`,
      [orgId, sourceId, targetId, edgeType, recipeId ?? null],
    );
    return rows[0];
  }

  async getLineage(orgId: string, datasetId: string) {
    const { rows: upstream } = await this.pool.query(
      `SELECT le.*, d.name as source_name FROM lineage_edges le
       JOIN datasets d ON d.id = le.source_id
       WHERE le.target_id=$1 AND le.org_id=$2`,
      [datasetId, orgId],
    );
    const { rows: downstream } = await this.pool.query(
      `SELECT le.*, d.name as target_name FROM lineage_edges le
       JOIN datasets d ON d.id = le.target_id
       WHERE le.source_id=$1 AND le.org_id=$2`,
      [datasetId, orgId],
    );
    return { upstream, downstream };
  }
}

import { Injectable, Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../db/db.module';

@Injectable()
export class LineageService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async getGraph(orgId: string, datasetId?: string) {
    const q = datasetId
      ? `SELECT le.id, le.source_id, le.target_id, le.edge_type, le.recipe_id,
                ds.name as source_name, dt.name as target_name
         FROM lineage_edges le
         JOIN datasets ds ON ds.id = le.source_id
         JOIN datasets dt ON dt.id = le.target_id
         WHERE le.org_id=$1 AND (le.source_id=$2 OR le.target_id=$2)`
      : `SELECT le.id, le.source_id, le.target_id, le.edge_type, le.recipe_id,
                ds.name as source_name, dt.name as target_name
         FROM lineage_edges le
         JOIN datasets ds ON ds.id = le.source_id
         JOIN datasets dt ON dt.id = le.target_id
         WHERE le.org_id=$1 LIMIT 500`;

    const params = datasetId ? [orgId, datasetId] : [orgId];
    const { rows: edges } = await this.pool.query(q, params);

    // Build node list from edges
    const nodeMap = new Map<string, { id: string; name: string }>();
    for (const e of edges) {
      nodeMap.set(e.source_id, { id: e.source_id, name: e.source_name });
      nodeMap.set(e.target_id, { id: e.target_id, name: e.target_name });
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges: edges.map(({ id, source_id, target_id, edge_type, recipe_id }) => ({
        id, sourceId: source_id, targetId: target_id, edgeType: edge_type, recipeId: recipe_id,
      })),
    };
  }
}

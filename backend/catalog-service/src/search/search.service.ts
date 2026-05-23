import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import { Client as EsClient } from '@elastic/elasticsearch';
import { Pool } from 'pg';
import { PG_POOL } from '../db/db.module';
import { log } from '@udp/sdk';

const ES_INDEX = 'udp_datasets';

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly es: EsClient;
  private esAvailable = false;

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    this.es = new EsClient({
      node: process.env.ELASTICSEARCH_URL ?? 'http://elasticsearch:9200',
    });
  }

  async onModuleInit() {
    try {
      await this.es.ping();
      this.esAvailable = true;
      await this.ensureIndex();
      log('catalog-service', 'info', 'elasticsearch_connected', {});
    } catch {
      log('catalog-service', 'warn', 'elasticsearch_unavailable', {});
    }
  }

  private async ensureIndex() {
    const exists = await this.es.indices.exists({ index: ES_INDEX });
    if (!exists) {
      await this.es.indices.create({
        index: ES_INDEX,
        mappings: {
          properties: {
            id: { type: 'keyword' },
            orgId: { type: 'keyword' },
            projectId: { type: 'keyword' },
            name: { type: 'text', analyzer: 'standard', fields: { keyword: { type: 'keyword' } } },
            description: { type: 'text' },
            storageLayer: { type: 'keyword' },
            tags: { type: 'keyword' },
            classification: { type: 'keyword' },
            rowCount: { type: 'long' },
            updatedAt: { type: 'date' },
          },
        },
      });
    }
  }

  async indexDataset(doc: {
    id: string;
    orgId: string;
    projectId: string;
    name: string;
    storageLayer: string;
    tags?: string[];
    rowCount?: number;
  }) {
    if (!this.esAvailable) return;
    try {
      await this.es.index({
        index: ES_INDEX,
        id: doc.id,
        document: { ...doc, updatedAt: new Date().toISOString() },
      });
    } catch (e: any) {
      log('catalog-service', 'warn', 'es_index_failed', { id: doc.id, error: String(e?.message) });
    }
  }

  async search(orgId: string, query: string, page = 1, pageSize = 20) {
    if (this.esAvailable) {
      return this.esSearch(orgId, query, page, pageSize);
    }
    return this.pgSearch(orgId, query, page, pageSize);
  }

  private async esSearch(orgId: string, query: string, page: number, pageSize: number) {
    const from = (page - 1) * pageSize;
    const result = await this.es.search({
      index: ES_INDEX,
      from,
      size: pageSize,
      query: {
        bool: {
          must: [
            { term: { orgId } },
            query
              ? {
                  multi_match: {
                    query,
                    fields: ['name^3', 'description', 'tags'],
                    fuzziness: 'AUTO',
                  },
                }
              : { match_all: {} },
          ],
        },
      },
    });
    const hits = result.hits.hits.map((h) => ({ ...(h._source as object), score: h._score }));
    return { hits, total: (result.hits.total as any)?.value ?? hits.length };
  }

  private async pgSearch(orgId: string, query: string, page: number, pageSize: number) {
    const offset = (page - 1) * pageSize;
    const pattern = query ? `%${query}%` : '%';
    const { rows } = await this.pool.query(
      `SELECT d.id, d.org_id as "orgId", d.project_id as "projectId", d.name,
              d.storage_layer as "storageLayer", d.row_count as "rowCount",
              ARRAY_AGG(ct.tag) FILTER (WHERE ct.tag IS NOT NULL) as tags
       FROM datasets d
       LEFT JOIN catalog_tags ct ON ct.dataset_id = d.id
       WHERE d.org_id=$1 AND d.name ILIKE $2
       GROUP BY d.id ORDER BY d.created_at DESC LIMIT $3 OFFSET $4`,
      [orgId, pattern, pageSize, offset],
    );
    const { rows: cnt } = await this.pool.query(
      `SELECT COUNT(*) FROM datasets WHERE org_id=$1 AND name ILIKE $2`,
      [orgId, pattern],
    );
    return { hits: rows, total: Number(cnt[0].count) };
  }
}

import { Injectable, Inject } from '@nestjs/common';
import { createClient } from '@clickhouse/client';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { REDIS_CLIENT } from '../db/db.module';
import { log } from '@udp/sdk';

@Injectable()
export class WarehouseService {
  private readonly ch: ReturnType<typeof createClient>;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {
    this.ch = createClient({
      url: process.env.CLICKHOUSE_URL ?? 'http://clickhouse:8123',
      username: process.env.CLICKHOUSE_USER ?? 'default',
      password: process.env.CLICKHOUSE_PASSWORD ?? '',
      database: process.env.CLICKHOUSE_DB ?? 'udp',
    });
  }

  async execute(orgId: string, sql: string): Promise<{ queryId: string; columns: string[]; rows: unknown[][] }> {
    const queryId = randomUUID();
    const start = Date.now();

    let columns: string[] = [];
    let rows: unknown[][] = [];

    try {
      const result = await this.ch.query({
        query: sql,
        format: 'JSONCompact',
        query_params: { org_id: orgId },
      });
      const data = await result.json<{ meta: { name: string }[]; data: unknown[][] }>();
      columns = data.meta.map((m) => m.name);
      rows = data.data;
    } catch (e: any) {
      throw new Error(`ClickHouse query failed: ${e.message}`);
    }

    const durationMs = Date.now() - start;
    log('compute-service', 'info', 'warehouse_query', { queryId, orgId, durationMs, rowCount: rows.length });

    // Cache result for 60s (key by hash of sql+orgId)
    const cacheKey = `wh:${Buffer.from(orgId + sql).toString('base64').slice(0, 32)}`;
    await this.redis.setex(cacheKey, 60, JSON.stringify({ columns, rows })).catch(() => {});

    return { queryId, columns, rows };
  }
}

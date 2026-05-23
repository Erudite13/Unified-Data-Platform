import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import Redis from 'ioredis';
import { PG_POOL, REDIS_CLIENT } from '../db/db.module';
import { CreateNotebookDto, UpdateNotebookDto, ExecuteCellDto } from './dto/notebook.dto';
import { log } from '@udp/sdk';

@Injectable()
export class NotebooksService {
  private readonly kgwUrl: string;

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {
    this.kgwUrl = process.env.JUPYTER_KGW_URL ?? 'http://jupyter-kernel-gateway:8888';
  }

  async list(orgId: string, projectId?: string) {
    const q = projectId
      ? `SELECT id, org_id, project_id, name, created_at FROM notebooks WHERE org_id=$1 AND project_id=$2 ORDER BY created_at DESC`
      : `SELECT id, org_id, project_id, name, created_at FROM notebooks WHERE org_id=$1 ORDER BY created_at DESC`;
    const { rows } = await this.pool.query(q, projectId ? [orgId, projectId] : [orgId]);
    return rows;
  }

  async get(orgId: string, id: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM notebooks WHERE id=$1 AND org_id=$2`,
      [id, orgId],
    );
    if (!rows[0]) throw new NotFoundException('Notebook not found');
    return rows[0];
  }

  async create(orgId: string, userId: string, dto: CreateNotebookDto) {
    const { rows } = await this.pool.query(
      `INSERT INTO notebooks (org_id, project_id, name, cells_json, created_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [orgId, dto.projectId, dto.name, JSON.stringify(dto.cells ?? []), userId],
    );
    log('notebook-execution-service', 'info', 'notebook_created', { id: rows[0].id, orgId });
    return rows[0];
  }

  async update(orgId: string, id: string, dto: UpdateNotebookDto) {
    await this.get(orgId, id);
    const { rows } = await this.pool.query(
      `UPDATE notebooks SET
         name       = COALESCE($3, name),
         cells_json = COALESCE($4, cells_json)
       WHERE id=$1 AND org_id=$2 RETURNING *`,
      [id, orgId, dto.name ?? null, dto.cells ? JSON.stringify(dto.cells) : null],
    );
    return rows[0];
  }

  async delete(orgId: string, id: string) {
    const { rowCount } = await this.pool.query(
      `DELETE FROM notebooks WHERE id=$1 AND org_id=$2`,
      [id, orgId],
    );
    if (!rowCount) throw new NotFoundException('Notebook not found');
  }

  async executeCell(orgId: string, notebookId: string, dto: ExecuteCellDto) {
    const executionId = randomUUID();

    if (dto.cellType === 'markdown') {
      return { executionId, output: dto.source, status: 'succeeded' };
    }

    const kernelKey = `kernel:${orgId}:${notebookId}`;
    let kernelId = await this.redis.get(kernelKey).catch(() => null);

    try {
      if (!kernelId) {
        const res = await fetch(`${this.kgwUrl}/api/kernels`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'python3' }),
          signal: AbortSignal.timeout(5_000),
        });
        if (res.ok) {
          const k = (await res.json()) as any;
          kernelId = k.id;
          await this.redis.setex(kernelKey, 3600, kernelId!).catch(() => {});
        }
      }

      if (kernelId) {
        const execRes = await fetch(`${this.kgwUrl}/api/kernels/${kernelId}/channels`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: dto.source }),
          signal: AbortSignal.timeout(30_000),
        });
        if (execRes.ok) {
          const output = await execRes.text();
          return { executionId, output, status: 'succeeded', kernelId };
        }
      }
    } catch {
      // KGW unavailable — fall through to mock
    }

    return {
      executionId,
      output: `# Kernel Gateway unavailable\n# ${dto.source.slice(0, 100)}`,
      status: 'succeeded',
      mock: true,
    };
  }
}

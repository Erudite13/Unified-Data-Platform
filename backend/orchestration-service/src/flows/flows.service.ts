import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { EventBus, log } from '@udp/sdk';
import { PG_POOL } from '../db/db.module';
import { CreateFlowDto, UpdateFlowDto } from './dto/flow.dto';

@Injectable()
export class FlowsService {
  private readonly bus: EventBus;

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    const rabbitUrl = process.env.RABBITMQ_URL ?? 'amqp://udp:udp@rabbitmq:5672';
    this.bus = new EventBus(rabbitUrl, 'orchestration-service');
  }

  async list(orgId: string, projectId?: string) {
    const q = projectId
      ? `SELECT id, org_id, project_id, name, nodes_json, edges_json, created_by, created_at
         FROM flows WHERE org_id=$1 AND project_id=$2 ORDER BY created_at DESC`
      : `SELECT id, org_id, project_id, name, nodes_json, edges_json, created_by, created_at
         FROM flows WHERE org_id=$1 ORDER BY created_at DESC`;
    const { rows } = await this.pool.query(q, projectId ? [orgId, projectId] : [orgId]);
    return rows;
  }

  async get(orgId: string, id: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM flows WHERE id=$1 AND org_id=$2`,
      [id, orgId],
    );
    if (!rows[0]) throw new NotFoundException('Flow not found');
    return rows[0];
  }

  async create(orgId: string, userId: string, dto: CreateFlowDto) {
    const { rows } = await this.pool.query(
      `INSERT INTO flows (org_id, project_id, name, nodes_json, edges_json, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [
        orgId,
        dto.projectId,
        dto.name,
        JSON.stringify(dto.nodes ?? []),
        JSON.stringify(dto.edges ?? []),
        userId,
      ],
    );
    await this.bus.publish('flow.created', {
      correlationId: randomUUID(),
      tenantId: orgId,
      projectId: dto.projectId,
      datasetId: '',
      jobId: randomUUID(),
      payload: { flowId: rows[0].id, name: dto.name },
      error: null,
    }).catch(() => {});
    log('orchestration-service', 'info', 'flow_created', { id: rows[0].id, orgId });
    return rows[0];
  }

  async update(orgId: string, id: string, dto: UpdateFlowDto) {
    await this.get(orgId, id);
    const { rows } = await this.pool.query(
      `UPDATE flows SET
         name       = COALESCE($3, name),
         nodes_json = COALESCE($4, nodes_json),
         edges_json = COALESCE($5, edges_json)
       WHERE id=$1 AND org_id=$2 RETURNING *`,
      [
        id,
        orgId,
        dto.name ?? null,
        dto.nodes ? JSON.stringify(dto.nodes) : null,
        dto.edges ? JSON.stringify(dto.edges) : null,
      ],
    );
    return rows[0];
  }

  async delete(orgId: string, id: string) {
    const { rowCount } = await this.pool.query(
      `DELETE FROM flows WHERE id=$1 AND org_id=$2`,
      [id, orgId],
    );
    if (!rowCount) throw new NotFoundException('Flow not found');
  }

  // Flow runs
  async triggerRun(orgId: string, flowId: string, userId: string) {
    const flow = await this.get(orgId, flowId);
    const { rows } = await this.pool.query(
      `INSERT INTO flow_runs (flow_id, org_id, status, triggered_by, started_at)
       VALUES ($1,$2,'queued',$3,NOW()) RETURNING *`,
      [flowId, orgId, userId],
    );
    const run = rows[0];

    await this.bus.publish('flow.run.started', {
      correlationId: randomUUID(),
      tenantId: orgId,
      projectId: flow.project_id,
      datasetId: '',
      jobId: run.id,
      payload: { flowId, runId: run.id, status: 'queued' },
      error: null,
    }).catch(() => {});

    log('orchestration-service', 'info', 'flow_run_triggered', { runId: run.id, flowId, orgId });
    return run;
  }

  async listRuns(orgId: string, flowId: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM flow_runs WHERE flow_id=$1 AND org_id=$2 ORDER BY started_at DESC LIMIT 50`,
      [flowId, orgId],
    );
    return rows;
  }

  async getRun(orgId: string, runId: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM flow_runs WHERE id=$1 AND org_id=$2`,
      [runId, orgId],
    );
    if (!rows[0]) throw new NotFoundException('Flow run not found');
    return rows[0];
  }

  async updateRunStatus(
    orgId: string,
    runId: string,
    status: 'running' | 'succeeded' | 'failed' | 'cancelled',
    logEntry?: Record<string, unknown>,
  ) {
    const { rows } = await this.pool.query(
      `UPDATE flow_runs SET
         status     = $3,
         finished_at = CASE WHEN $3 IN ('succeeded','failed','cancelled') THEN NOW() ELSE finished_at END,
         log_json   = COALESCE(log_json, '[]'::jsonb) || $4::jsonb
       WHERE id=$1 AND org_id=$2 RETURNING *`,
      [runId, orgId, status, JSON.stringify(logEntry ? [logEntry] : [])],
    );
    if (!rows[0]) throw new NotFoundException('Flow run not found');
    return rows[0];
  }
}

import { Injectable, Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../db/db.module';

export interface WriteAuditDto {
  orgId: string;
  userId?: string;
  action: string;
  resourceType: string;
  resourceId: string;
  detailsJson?: Record<string, unknown>;
  ipAddress?: string;
}

@Injectable()
export class AuditService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async write(dto: WriteAuditDto) {
    await this.pool.query(
      `INSERT INTO audit_log (org_id, user_id, action, resource_type, resource_id, details_json, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6,$7::inet)`,
      [
        dto.orgId,
        dto.userId ?? null,
        dto.action,
        dto.resourceType,
        dto.resourceId,
        JSON.stringify(dto.detailsJson ?? {}),
        dto.ipAddress ?? null,
      ],
    );
  }

  async query(orgId: string, opts: { page?: number; pageSize?: number; action?: string; resourceType?: string }) {
    const page = opts.page ?? 1;
    const pageSize = opts.pageSize ?? 50;
    const offset = (page - 1) * pageSize;

    const conditions: string[] = ['org_id=$1'];
    const params: unknown[] = [orgId];
    let idx = 2;

    if (opts.action) {
      conditions.push(`action=$${idx++}`);
      params.push(opts.action);
    }
    if (opts.resourceType) {
      conditions.push(`resource_type=$${idx++}`);
      params.push(opts.resourceType);
    }

    const where = conditions.join(' AND ');
    const { rows } = await this.pool.query(
      `SELECT id, org_id, user_id, action, resource_type, resource_id, details_json, ip_address, occurred_at
       FROM audit_log WHERE ${where} ORDER BY occurred_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, pageSize, offset],
    );
    const { rows: cnt } = await this.pool.query(
      `SELECT COUNT(*) FROM audit_log WHERE ${where}`,
      params,
    );
    return { entries: rows, total: Number(cnt[0].count), page, pageSize };
  }
}

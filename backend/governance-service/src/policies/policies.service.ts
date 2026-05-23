import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../db/db.module';
import { log } from '@udp/sdk';

export interface CreatePolicyDto {
  name: string;
  policyType: string;
  rulesJson: Record<string, unknown>;
}

@Injectable()
export class PoliciesService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async list(orgId: string) {
    const { rows } = await this.pool.query(
      `SELECT id, name, policy_type, rules_json, enabled, created_by, created_at
       FROM governance_policies WHERE org_id=$1 ORDER BY created_at DESC`,
      [orgId],
    );
    return rows;
  }

  async get(orgId: string, id: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM governance_policies WHERE id=$1 AND org_id=$2`,
      [id, orgId],
    );
    if (!rows[0]) throw new NotFoundException('Policy not found');
    return rows[0];
  }

  async create(orgId: string, userId: string, dto: CreatePolicyDto) {
    const { rows } = await this.pool.query(
      `INSERT INTO governance_policies (org_id, name, policy_type, rules_json, created_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [orgId, dto.name, dto.policyType, JSON.stringify(dto.rulesJson), userId],
    );
    log('governance-service', 'info', 'policy_created', { id: rows[0].id, orgId });
    return rows[0];
  }

  async toggle(orgId: string, id: string, enabled: boolean) {
    const { rows } = await this.pool.query(
      `UPDATE governance_policies SET enabled=$3 WHERE id=$1 AND org_id=$2 RETURNING *`,
      [id, orgId, enabled],
    );
    if (!rows[0]) throw new NotFoundException('Policy not found');
    return rows[0];
  }

  async delete(orgId: string, id: string) {
    const { rowCount } = await this.pool.query(
      `DELETE FROM governance_policies WHERE id=$1 AND org_id=$2`,
      [id, orgId],
    );
    if (!rowCount) throw new NotFoundException('Policy not found');
  }
}

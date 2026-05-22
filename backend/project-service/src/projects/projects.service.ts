import { Injectable, Inject, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../db/db.module';
import { CreateProjectDto } from './dto/create-project.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { EventBus } from '@udp/sdk';

const bus = new EventBus(
  process.env.RABBITMQ_URL ?? 'amqp://udp:udp@rabbitmq:5672',
  'project-service',
);

@Injectable()
export class ProjectsService {
  constructor(@Inject(PG_POOL) private readonly db: Pool) {}

  async list(orgId: string, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const [rows, count] = await Promise.all([
      this.db.query(
        `SELECT p.id, p.name, p.description, p.created_at, p.updated_at,
                u.email as created_by_email
         FROM projects p JOIN users u ON u.id = p.created_by
         WHERE p.org_id=$1 AND p.archived_at IS NULL
         ORDER BY p.created_at DESC LIMIT $2 OFFSET $3`,
        [orgId, limit, offset],
      ),
      this.db.query(
        `SELECT COUNT(*) FROM projects WHERE org_id=$1 AND archived_at IS NULL`,
        [orgId],
      ),
    ]);
    const total = Number(count.rows[0].count);
    return { data: rows.rows, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async get(orgId: string, id: string) {
    const res = await this.db.query(
      `SELECT p.*, array_agg(json_build_object('userId', pm.user_id, 'role', pm.role, 'email', u.email)) as members
       FROM projects p
       LEFT JOIN project_members pm ON pm.project_id = p.id
       LEFT JOIN users u ON u.id = pm.user_id
       WHERE p.id=$1 AND p.org_id=$2 AND p.archived_at IS NULL
       GROUP BY p.id`,
      [id, orgId],
    );
    if (!res.rowCount) throw new NotFoundException('Project not found');
    return res.rows[0];
  }

  async create(orgId: string, userId: string, dto: CreateProjectDto) {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const res = await client.query(
        `INSERT INTO projects (org_id, name, description, created_by) VALUES ($1,$2,$3,$4)
         RETURNING id, name, description, created_at`,
        [orgId, dto.name, dto.description ?? null, userId],
      );
      const project = res.rows[0];
      await client.query(
        `INSERT INTO project_members (project_id, user_id, role) VALUES ($1,$2,'owner')`,
        [project.id, userId],
      );
      await client.query('COMMIT');

      bus.publish('project.created', {
        correlationId: project.id, tenantId: orgId, projectId: project.id,
        datasetId: '', jobId: '', payload: { name: dto.name },
      }).catch(() => {});

      return project;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async archive(orgId: string, userId: string, id: string) {
    const check = await this.db.query(
      `SELECT created_by FROM projects WHERE id=$1 AND org_id=$2 AND archived_at IS NULL`,
      [id, orgId],
    );
    if (!check.rowCount) throw new NotFoundException('Project not found');
    if (check.rows[0].created_by !== userId) throw new ForbiddenException('Only the project owner can archive');

    await this.db.query(`UPDATE projects SET archived_at=now() WHERE id=$1`, [id]);
    bus.publish('project.deleted', {
      correlationId: id, tenantId: orgId, projectId: id,
      datasetId: '', jobId: '', payload: {},
    }).catch(() => {});
  }

  async addMember(orgId: string, projectId: string, dto: AddMemberDto) {
    await this.db.query(
      `INSERT INTO project_members (project_id, user_id, role) VALUES ($1,$2,$3)
       ON CONFLICT (project_id, user_id) DO UPDATE SET role=EXCLUDED.role`,
      [projectId, dto.userId, dto.role],
    );
  }

  async removeMember(projectId: string, userId: string) {
    await this.db.query(
      `DELETE FROM project_members WHERE project_id=$1 AND user_id=$2`,
      [projectId, userId],
    );
  }
}

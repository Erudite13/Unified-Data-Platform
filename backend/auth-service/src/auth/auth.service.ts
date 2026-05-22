import {
  Injectable,
  Inject,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';
import { Redis } from 'ioredis';
import { randomUUID } from 'crypto';
import { PG_POOL } from '../db/db.module';
import { REDIS_CLIENT } from './auth.module';
import { hashToken, generateRefreshToken } from '../crypto/token-crypto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload, OrgRole } from '@udp/types';
import { log } from '@udp/sdk';

const BCRYPT_ROUNDS = 12;
const ACCESS_TTL = Number(process.env.JWT_ACCESS_TOKEN_TTL ?? 900);
const REFRESH_TTL = Number(process.env.JWT_REFRESH_TOKEN_TTL ?? 604800);

@Injectable()
export class AuthService {
  constructor(
    @Inject(PG_POOL) private readonly db: Pool,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const slug = dto.orgName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const orgCheck = await client.query('SELECT id FROM organizations WHERE slug=$1', [slug]);
      if (orgCheck.rowCount) throw new ConflictException('Organization slug already taken');

      const orgRes = await client.query(
        `INSERT INTO organizations (slug, name) VALUES ($1, $2) RETURNING id, slug, name, plan`,
        [slug, dto.orgName],
      );
      const org = orgRes.rows[0];

      const hash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
      const userRes = await client.query(
        `INSERT INTO users (org_id, email, password_hash, display_name, org_role)
         VALUES ($1, $2, $3, $4, 'admin') RETURNING id, email, display_name, org_role`,
        [org.id, dto.email.toLowerCase(), hash, dto.displayName ?? null],
      );
      const user = userRes.rows[0];
      await client.query('COMMIT');

      this.writeAudit(user.id, org.id, 'user.registered', 'user', user.id).catch(() => {});
      return this.issueTokenPair(user, org);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async login(dto: LoginDto) {
    const res = await this.db.query(
      `SELECT u.id, u.email, u.display_name, u.org_role, u.password_hash,
              o.id as org_id, o.slug, o.name as org_name, o.plan
       FROM users u JOIN organizations o ON o.id = u.org_id
       WHERE u.email=$1 AND u.is_active=true`,
      [dto.email.toLowerCase()],
    );
    if (!res.rowCount) throw new UnauthorizedException('Invalid credentials');
    const row = res.rows[0];
    const ok = await bcrypt.compare(dto.password, row.password_hash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    const user = { id: row.id, email: row.email, display_name: row.display_name, org_role: row.org_role };
    const org  = { id: row.org_id, slug: row.slug, name: row.org_name, plan: row.plan };
    this.writeAudit(user.id, org.id, 'user.login', 'user', user.id).catch(() => {});
    return this.issueTokenPair(user, org);
  }

  async me(userId: string) {
    const res = await this.db.query(
      `SELECT u.id, u.email, u.display_name, u.org_role,
              o.id as org_id, o.slug, o.name as org_name, o.plan, o.settings
       FROM users u JOIN organizations o ON o.id = u.org_id
       WHERE u.id=$1`,
      [userId],
    );
    if (!res.rowCount) throw new UnauthorizedException('User not found');
    const r = res.rows[0];
    return {
      user: { id: r.id, email: r.email, displayName: r.display_name, role: r.org_role },
      org: { id: r.org_id, slug: r.slug, name: r.org_name, plan: r.plan, settings: r.settings },
    };
  }

  async refresh(rawToken: string) {
    const hash = hashToken(rawToken);
    const res = await this.db.query(
      `SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at,
              u.email, u.org_role,
              o.id as org_id, o.slug, o.name as org_name, o.plan
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       JOIN organizations o ON o.id = u.org_id
       WHERE rt.token_hash=$1`,
      [hash],
    );
    if (!res.rowCount) throw new UnauthorizedException('Invalid refresh token');
    const row = res.rows[0];
    if (row.revoked_at || new Date(row.expires_at) < new Date()) {
      throw new UnauthorizedException('Refresh token expired or revoked');
    }

    // Revoke old token, issue new pair
    await this.db.query('UPDATE refresh_tokens SET revoked_at=now() WHERE id=$1', [row.id]);
    await this.redis.del(`refresh:${row.user_id}:${row.id}`);

    const user = { id: row.user_id, email: row.email, org_role: row.org_role };
    const org  = { id: row.org_id, slug: row.slug, name: row.org_name, plan: row.plan };
    return this.issueTokenPair(user, org);
  }

  private async issueTokenPair(user: { id: string; email: string; org_role: string }, org: { id: string; slug: string; name: string; plan: string }) {
    const payload: JwtPayload = { sub: user.id, orgId: org.id, role: user.org_role as OrgRole, email: user.email };
    const accessToken = this.jwt.sign(payload, { expiresIn: ACCESS_TTL });

    const rawRefresh = generateRefreshToken();
    const tokenHash  = hashToken(rawRefresh);
    const expiresAt  = new Date(Date.now() + REFRESH_TTL * 1000);
    const tokenId    = randomUUID();

    await this.db.query(
      `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)`,
      [tokenId, user.id, tokenHash, expiresAt],
    );
    await this.redis.set(`refresh:${user.id}:${tokenId}`, '1', 'EX', REFRESH_TTL);

    log('auth-service', 'info', 'token issued', { userId: user.id, orgId: org.id });
    return { accessToken, refreshToken: rawRefresh, expiresIn: ACCESS_TTL, user: { id: user.id, email: user.email }, org };
  }

  private async writeAudit(userId: string, orgId: string, action: string, resourceType: string, resourceId: string) {
    await this.db.query(
      `INSERT INTO audit_log (org_id, user_id, action, resource_type, resource_id) VALUES ($1, $2, $3, $4, $5)`,
      [orgId, userId, action, resourceType, resourceId],
    );
  }
}

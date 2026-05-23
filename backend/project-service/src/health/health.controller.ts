import { Controller, Get, Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../db/db.module';

@Controller()
export class HealthController {
  constructor(@Inject(PG_POOL) private readonly db: Pool) {}

  @Get('health')
  health() {
    return { status: 'ok', service: 'project-service' };
  }

  @Get('ready')
  async ready() {
    await this.db.query('SELECT 1');
    return { status: 'ready' };
  }

  @Get('metrics')
  metrics() {
    return { service: 'project-service', uptime: process.uptime() };
  }
}

import { Module, Global } from '@nestjs/common';
import { Pool } from 'pg';
import Redis from 'ioredis';

export const PG_POOL = 'PG_POOL';
export const REDIS_CLIENT = 'REDIS_CLIENT';

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      useFactory: () =>
        new Pool({
          host: process.env.POSTGRES_HOST ?? 'postgres',
          port: Number(process.env.POSTGRES_PORT ?? 5432),
          database: process.env.POSTGRES_DB ?? 'udp',
          user: process.env.POSTGRES_USER ?? 'udp',
          password: process.env.POSTGRES_PASSWORD ?? 'udp',
          max: 5,
        }),
    },
    {
      provide: REDIS_CLIENT,
      useFactory: () =>
        new Redis({
          host: process.env.REDIS_HOST ?? 'redis',
          port: Number(process.env.REDIS_PORT ?? 6379),
          lazyConnect: true,
        }),
    },
  ],
  exports: [PG_POOL, REDIS_CLIENT],
})
export class DbModule {}

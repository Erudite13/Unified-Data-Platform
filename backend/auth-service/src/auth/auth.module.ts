import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Redis } from 'ioredis';
import { DbModule } from '../db/db.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Module({
  imports: [
    DbModule,
    PassportModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        privateKey: Buffer.from(process.env.JWT_PRIVATE_KEY ?? '', 'base64').toString('utf8'),
        publicKey:  Buffer.from(process.env.JWT_PUBLIC_KEY  ?? '', 'base64').toString('utf8'),
        signOptions: { algorithm: 'RS256' },
      }),
    }),
  ],
  providers: [
    AuthService,
    JwtStrategy,
    {
      provide: REDIS_CLIENT,
      useFactory: () => new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379'),
    },
  ],
  controllers: [AuthController],
})
export class AuthModule {}

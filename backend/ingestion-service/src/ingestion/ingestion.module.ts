import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { IngestionController } from './ingestion.controller';
import { IngestionService } from './ingestion.service';
import { MinioService } from '../storage/minio.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [IngestionController],
  providers: [IngestionService, MinioService, JwtStrategy],
})
export class IngestionModule {}

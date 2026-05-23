import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { DatasetsController } from './datasets.controller';
import { DatasetsService } from './datasets.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [DatasetsController],
  providers: [DatasetsService, JwtStrategy],
})
export class DatasetsModule {}

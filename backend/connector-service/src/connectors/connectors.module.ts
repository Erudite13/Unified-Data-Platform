import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { ConnectorsController } from './connectors.controller';
import { ConnectorsService } from './connectors.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [ConnectorsController],
  providers: [ConnectorsService, JwtStrategy],
})
export class ConnectorsModule {}

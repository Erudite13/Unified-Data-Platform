import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { FlowsController } from './flows.controller';
import { FlowsService } from './flows.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [FlowsController],
  providers: [FlowsService, JwtStrategy],
})
export class FlowsModule {}

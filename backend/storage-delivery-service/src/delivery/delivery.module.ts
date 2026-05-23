import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { DeliveryController } from './delivery.controller';
import { DeliveryService } from './delivery.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [DeliveryController],
  providers: [DeliveryService, JwtStrategy],
})
export class DeliveryModule {}

import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, JwtStrategy],
})
export class NotificationsModule {}

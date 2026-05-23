import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { NotebooksController } from './notebooks.controller';
import { NotebooksService } from './notebooks.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [NotebooksController],
  providers: [NotebooksService, JwtStrategy],
})
export class NotebooksModule {}

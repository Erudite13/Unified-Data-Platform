import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { DbModule } from '../db/db.module';
import { JwtStrategy } from '../auth/jwt.strategy';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';

@Module({
  imports: [DbModule, PassportModule],
  providers: [ProjectsService, JwtStrategy],
  controllers: [ProjectsController],
})
export class ProjectsModule {}

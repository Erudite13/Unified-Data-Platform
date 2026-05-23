import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { GovernanceController } from './governance.controller';
import { PoliciesService } from '../policies/policies.service';
import { AuditService } from '../audit/audit.service';
import { LineageService } from '../lineage/lineage.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [GovernanceController],
  providers: [PoliciesService, AuditService, LineageService, JwtStrategy],
})
export class GovernanceModule {}

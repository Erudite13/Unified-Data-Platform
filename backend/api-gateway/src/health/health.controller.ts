import { Controller, Get } from '@nestjs/common';
import { buildRegistry } from '../proxy/service-registry';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'api-gateway' };
  }

  @Get('ready')
  ready() {
    return { status: 'ready', service: 'api-gateway' };
  }

  @Get('metrics')
  metrics() {
    return { service: 'api-gateway', uptime: process.uptime() };
  }

  @Get('services')
  services() {
    return {
      services: buildRegistry().map((s) => ({
        name: s.name,
        pathPrefix: s.pathPrefix,
        upstream: s.upstream,
        public: s.public ?? false,
      })),
    };
  }
}

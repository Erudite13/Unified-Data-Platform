import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'ai-service' };
  }

  @Get('ready')
  ready() {
    const hasKey = !!(process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY);
    return { status: hasKey ? 'ready' : 'degraded', hasAiKey: hasKey };
  }

  @Get('metrics')
  metrics() {
    return { service: 'ai-service', uptime: process.uptime() };
  }
}

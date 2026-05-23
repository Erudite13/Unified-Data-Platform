import { Controller, Get, Sse, Request, UseGuards, MessageEvent, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Observable, map } from 'rxjs';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { NotificationsService } from './notifications.service';
import { ok } from '@udp/sdk';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly svc: NotificationsService) {}

  @Sse('stream')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'SSE stream — subscribe to org-scoped real-time events' })
  stream(@Request() req: any): Observable<MessageEvent> {
    return this.svc.getSubject(req.user.orgId).pipe(
      map((event) => ({ data: JSON.stringify(event) }) as MessageEvent),
    );
  }

  @Get('health')
  health() { return { status: 'ok', service: 'notification-service' }; }

  @Get('ready')
  ready() { return { status: 'ready' }; }

  @Get('metrics')
  metrics() {
    return {
      service: 'notification-service',
      uptime: process.uptime(),
      activeSubscriptions: 0,
    };
  }
}

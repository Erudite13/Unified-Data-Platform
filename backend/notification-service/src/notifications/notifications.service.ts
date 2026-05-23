import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { connect, Connection, Channel } from 'amqplib';
import { log } from '@udp/sdk';

export interface NotificationEvent {
  type: string;
  orgId: string;
  payload: unknown;
  timestamp: string;
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly subjects = new Map<string, Subject<NotificationEvent>>();
  private connection?: Connection;
  private channel?: Channel;

  getSubject(orgId: string): Subject<NotificationEvent> {
    if (!this.subjects.has(orgId)) {
      this.subjects.set(orgId, new Subject<NotificationEvent>());
    }
    return this.subjects.get(orgId)!;
  }

  broadcast(orgId: string, event: Omit<NotificationEvent, 'orgId' | 'timestamp'>) {
    const subject = this.getSubject(orgId);
    subject.next({ ...event, orgId, timestamp: new Date().toISOString() });
  }

  async onModuleInit() {
    const rabbitUrl = process.env.RABBITMQ_URL ?? 'amqp://udp:udp@rabbitmq:5672';
    try {
      this.connection = await connect(rabbitUrl);
      this.channel = await this.connection.createChannel();

      const queues = [
        'udp.flow.runs',
        'udp.compute.jobs',
        'udp.ingestion',
        'udp.dataset.events',
        'udp.projects',
        'udp.catalog',
      ];

      for (const queue of queues) {
        try {
          await this.channel.assertQueue(queue, { durable: true });
          await this.channel.consume(queue, (msg) => {
            if (!msg) return;
            try {
              const event = JSON.parse(msg.content.toString());
              const orgId = event.tenantId ?? event.orgId;
              if (orgId) {
                this.broadcast(orgId, { type: queue, payload: event.payload ?? event });
              }
            } catch { /* skip malformed messages */ }
            this.channel!.ack(msg);
          });
        } catch {
          // Queue may not exist yet — skip
        }
      }
      log('notification-service', 'info', 'rabbitmq_consumer_started', { queues });
    } catch (e: any) {
      log('notification-service', 'warn', 'rabbitmq_unavailable', { error: String(e?.message) });
    }
  }

  async onModuleDestroy() {
    await this.channel?.close().catch(() => {});
    await this.connection?.close().catch(() => {});
    for (const subject of this.subjects.values()) subject.complete();
  }
}

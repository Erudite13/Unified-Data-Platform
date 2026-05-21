import amqp from "amqplib";
import { randomUUID } from "crypto";
import { EXCHANGE, PipelineEvent, PipelineEventType } from "@udp/event-contracts";
import { ApiResponse } from "@udp/types";
export function correlationId(value?: string): string { return value || randomUUID(); }
export function ok<T>(data: T, cid = correlationId()): ApiResponse<T> { return { success: true, data, error: null, correlationId: cid }; }
export function fail(code: string, message: string, details?: unknown, cid = correlationId()): ApiResponse<never> { return { success: false, data: null, error: { code, message, details }, correlationId: cid }; }
export function log(service: string, level: "info" | "warn" | "error", message: string, meta: Record<string, unknown> = {}) { console.log(JSON.stringify({ ts: new Date().toISOString(), service, level, message, ...meta })); }
export class EventBus { constructor(private readonly url: string, private readonly producer: string) {} async publish<T>(eventType: PipelineEventType, envelope: Omit<PipelineEvent<T>, "eventId" | "eventType" | "timestamp" | "producer">): Promise<PipelineEvent<T>> { const conn = await amqp.connect(this.url); const ch = await conn.createChannel(); await ch.assertExchange(EXCHANGE, "topic", { durable: true }); const event: PipelineEvent<T> = { ...envelope, eventId: randomUUID(), eventType, timestamp: new Date().toISOString(), producer: this.producer }; ch.publish(EXCHANGE, eventType, Buffer.from(JSON.stringify(event)), { persistent: true, contentType: "application/json", correlationId: event.correlationId }); await ch.close(); await conn.close(); return event; } }

import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'notification-service';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Get('notifications') notifications() { return ok([{ id: 'n1', type: 'job.succeeded', message: 'Sample pipeline completed', createdAt: new Date().toISOString() }]); }
  @Post('notifications') create(@Body() body: any) { const id = randomUUID(); const notification = { id, ...body, createdAt: new Date().toISOString() }; memory.set(id, notification); return ok(notification); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('notification-service API').setDescription('Unified Data Platform notification-service').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8089), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8089) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

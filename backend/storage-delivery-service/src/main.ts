import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'storage-delivery-service';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Post('publish') async publish(@Body() body: any) { const target = body.target || 'clickhouse'; const event = await bus.publish('dataset.published', { correlationId: randomUUID(), tenantId: body.tenantId || 'local', projectId: body.projectId || 'default', datasetId: body.datasetId || 'sample', jobId: randomUUID(), payload: { target, table: body.table || 'curated_dataset', status: 'published' }, error: null }); return ok({ target, status: 'published', event }); }
  @Get('targets') targets() { return ok(['clickhouse','elasticsearch','postgresql']); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('storage-delivery-service API').setDescription('Unified Data Platform storage-delivery-service').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8088), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8088) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

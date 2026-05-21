import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'orchestration-service';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Post('pipelines') createPipeline(@Body() body: any) { const id = randomUUID(); const pipeline = { id, name: body.name, nodes: body.nodes || [], edges: body.edges || [], createdAt: new Date().toISOString() }; memory.set(id, pipeline); return ok(pipeline); }
  @Post('pipelines/:id/run') run(@Param('id') id: string) { return ok({ id: randomUUID(), pipelineId: id, status: 'queued', steps: ['ingestion','parsing','quality','normalization','profiling','recipes','notebooks','storage'] }); }
  @Get('pipelines/:id/runs') runs(@Param('id') id: string) { return ok([{ id: 'local-run', pipelineId: id, status: 'succeeded', durationMs: 1320 }]); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('orchestration-service API').setDescription('Unified Data Platform orchestration-service').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8084), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8084) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'api-gateway';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Get('services') services() { return ok({ services: ['auth-service','connector-service','ingestion-service','metadata-service','orchestration-service','recipe-execution-service','notebook-execution-service','storage-delivery-service','notification-service'], pythonServices: ['parsing-service','quality-service','normalization-service','profiling-service'] }); }
  @Post('ai/sql/generate') generateSql(@Body() body: any) { return ok({ sql: `SELECT * FROM ${body?.dataset || 'dataset'} LIMIT 100`, provider: process.env.AI_PROVIDER || 'mock' }); }
  @Post('ai/sql/explain') explainSql(@Body() body: any) { return ok({ explanation: 'This query reads data, applies requested filters, and returns dashboard-ready rows.', sql: body?.sql || '' }); }
  @Post('ai/python/generate') generatePython(@Body() body: any) { return ok({ code: `df = df.dropna()\n# ${body?.intent || 'apply transformation'}\nresult = df`, provider: process.env.AI_PROVIDER || 'mock' }); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('api-gateway API').setDescription('Unified Data Platform api-gateway').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8080), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8080) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

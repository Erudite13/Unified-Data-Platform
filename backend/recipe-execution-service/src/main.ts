import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'recipe-execution-service';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Post('recipes/preview-sql') preview(@Body() body: any) { return ok({ sql: `SELECT ${body.columns?.join(', ') || '*'} FROM ${body.source || 'dataset'} WHERE ${body.filter || '1=1'}` }); }
  @Post('recipes/execute') async execute(@Body() body: any) { const recipeId = randomUUID(); const event = await bus.publish('recipe.executed', { correlationId: randomUUID(), tenantId: body.tenantId || 'local', projectId: body.projectId || 'default', datasetId: body.datasetId || 'sample', jobId: randomUUID(), payload: { recipeId, type: body.type || 'sql', outputDatasetId: randomUUID() }, error: null }); return ok({ recipeId, status: 'succeeded', event }); }
  @Post('sql/execute') executeSql(@Body() body: any) { return ok({ rows: [{ order_id: 'A-100', amount: 42.2 }], columns: ['order_id','amount'], plan: ['Parse SQL','Optimize projection','Scan local dataset','Return preview'], sql: body.sql }); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('recipe-execution-service API').setDescription('Unified Data Platform recipe-execution-service').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8086), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8086) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

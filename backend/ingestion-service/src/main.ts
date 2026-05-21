import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'ingestion-service';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Post('datasets/upload') @UseInterceptors(FileInterceptor('file')) async upload(@UploadedFile() file: any, @Body() body: any) { const datasetId = randomUUID(); const event = await bus.publish('dataset.ingested', { correlationId: randomUUID(), tenantId: body.tenantId || 'local', projectId: body.projectId || 'default', datasetId, jobId: randomUUID(), payload: { datasetId, fileName: file?.originalname || body.fileName || 'inline.csv', minioKey: `raw/${datasetId}`, status: 'ingested' }, error: null }); return ok({ datasetId, event }); }
  @Post('datasets/register') async register(@Body() body: any) { const datasetId = randomUUID(); memory.set(datasetId, { id: datasetId, ...body, lifecycle: 'registered' }); return ok(memory.get(datasetId)); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('ingestion-service API').setDescription('Unified Data Platform ingestion-service').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8083), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8083) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

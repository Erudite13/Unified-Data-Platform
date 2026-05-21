import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'notebook-execution-service';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Post('notebooks') createNotebook(@Body() body: any) { const id = randomUUID(); const notebook = { id, name: body.name || 'Untitled Notebook', cells: body.cells || [], datasetIds: body.datasetIds || [], updatedAt: new Date().toISOString() }; memory.set(id, notebook); return ok(notebook); }
  @Get('notebooks/:id') getNotebook(@Param('id') id: string) { return ok(memory.get(id) || { id, name: 'Exploration Notebook', cells: [], datasetIds: [] }); }
  @Post('notebooks/:id/cells/execute') async executeCell(@Param('id') id: string, @Body() body: any) { const output = body.type === 'sql' ? 'Returned 10 preview rows' : 'Python cell executed successfully'; const event = await bus.publish('notebook.executed', { correlationId: randomUUID(), tenantId: body.tenantId || 'local', projectId: body.projectId || 'default', datasetId: body.datasetId || 'sample', jobId: randomUUID(), payload: { notebookId: id, cellId: body.cellId || randomUUID(), output }, error: null }); return ok({ status: 'succeeded', output, event }); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('notebook-execution-service API').setDescription('Unified Data Platform notebook-execution-service').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8087), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8087) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

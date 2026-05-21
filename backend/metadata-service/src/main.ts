import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'metadata-service';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Post('datasets') createDataset(@Body() body: any) { const id = body.id || randomUUID(); const dataset = { id, lifecycle: body.lifecycle || 'registered', columns: body.columns || [], ...body, updatedAt: new Date().toISOString() }; memory.set(id, dataset); return ok(dataset); }
  @Get('datasets') datasets() { return ok(Array.from(memory.values())); }
  @Get('datasets/:id') dataset(@Param('id') id: string) { return ok(memory.get(id) || { id, name: 'sample_orders', lifecycle: 'profiled', columns: [{ name: 'order_id', type: 'string', nullable: false }, { name: 'amount', type: 'number', nullable: true }] }); }
  @Post('lineage') lineage(@Body() body: any) { const id = randomUUID(); memory.set(id, { id, ...body }); return ok(memory.get(id)); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('metadata-service API').setDescription('Unified Data Platform metadata-service').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8085), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8085) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

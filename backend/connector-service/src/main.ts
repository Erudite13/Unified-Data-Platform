import { Body, Controller, Get, Module, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { ok, fail, log, EventBus } from '@udp/sdk';
const serviceName = 'connector-service';
const rabbitUrl = process.env.RABBITMQ_URL || 'amqp://udp:udp@rabbitmq:5672';
const bus = new EventBus(rabbitUrl, serviceName);
const memory = new Map<string, any>();
@Controller()
class AppController {
  @Get('health') health() { return ok({ service: serviceName, status: 'healthy', uptime: process.uptime() }); }
  @Get('ready') ready() { return ok({ service: serviceName, status: 'ready' }); }
  @Get('metrics') metrics() { return ok({ service: serviceName, records: memory.size }); }
  @Post('connectors/validate') validate(@Body() body: any) { const missing = ['name','type','config'].filter((k) => !body[k]); return missing.length ? fail('VALIDATION_ERROR','Missing connector fields',{ missing }) : ok({ valid: true, type: body.type }); }
  @Post('connectors/test') test(@Body() body: any) { return ok({ reachable: true, type: body.type, checkedAt: new Date().toISOString(), mode: 'local-mock' }); }
  @Post('connectors') save(@Body() body: any) { const id = randomUUID(); const connector = { id, ...body, createdAt: new Date().toISOString() }; memory.set(id, connector); return ok(connector); }
  @Get('connectors') list() { return ok(Array.from(memory.values())); }
  @Get('connectors/:id/datasets') browse(@Param('id') id: string) { return ok([{ id: `${id}-sample`, name: 'sample_orders.csv', rows: 2500 }, { id: `${id}-events`, name: 'events.json', rows: 800 }]); }
}
@Module({ controllers: [AppController] })
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error','warn','log'] });
  app.enableCors();
  const config = new DocumentBuilder().setTitle('connector-service API').setDescription('Unified Data Platform connector-service').setVersion('0.1.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 8082), '0.0.0.0');
  log(serviceName, 'info', 'service_started', { port: Number(process.env.PORT || 8082) });
}
bootstrap().catch((err) => { log(serviceName, 'error', 'bootstrap_failed', { error: String(err) }); process.exit(1); });

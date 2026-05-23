import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { WarehouseService } from './warehouse.service';
import { ok } from '@udp/sdk';

class ExecuteQueryDto {
  @ApiProperty({ description: 'SQL to run on ClickHouse gold layer' })
  @IsString()
  sql: string;
}

@ApiTags('compute/warehouse')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('compute/warehouse')
export class WarehouseController {
  constructor(private readonly svc: WarehouseService) {}

  @Post('execute')
  @ApiOperation({ summary: 'Execute SQL on ClickHouse SQL Warehouse' })
  async execute(@Request() req: any, @Body() dto: ExecuteQueryDto) {
    return ok(await this.svc.execute(req.user.orgId, dto.sql));
  }
}

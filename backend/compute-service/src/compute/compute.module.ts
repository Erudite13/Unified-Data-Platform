import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { SparkController } from '../spark/spark.controller';
import { SparkService } from '../spark/spark.service';
import { WarehouseController } from '../warehouse/warehouse.controller';
import { WarehouseService } from '../warehouse/warehouse.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [SparkController, WarehouseController],
  providers: [SparkService, WarehouseService, JwtStrategy],
})
export class ComputeModule {}

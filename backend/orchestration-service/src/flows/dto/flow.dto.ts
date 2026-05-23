import { IsString, IsOptional, IsUUID, IsArray, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFlowDto {
  @ApiProperty() @IsUUID() projectId: string;
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() nodes?: unknown[];
  @ApiPropertyOptional() @IsOptional() @IsArray() edges?: unknown[];
}

export class UpdateFlowDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() nodes?: unknown[];
  @ApiPropertyOptional() @IsOptional() @IsArray() edges?: unknown[];
}

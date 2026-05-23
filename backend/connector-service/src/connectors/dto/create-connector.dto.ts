import { IsString, IsIn, IsOptional, IsUUID, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ConnectorType } from '@udp/types';

export class CreateConnectorDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ enum: ['postgresql', 'mysql', 's3', 'csv', 'rest_api'] })
  @IsIn(['postgresql', 'mysql', 's3', 'csv', 'rest_api'])
  type: ConnectorType;

  @ApiProperty({ description: 'Raw config object — will be AES-256-GCM encrypted at rest' })
  @IsObject()
  config: Record<string, unknown>;

  @ApiPropertyOptional() @IsOptional() @IsUUID() projectId?: string;
}

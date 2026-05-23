import { IsString, IsOptional, IsUUID, IsObject, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDatasetDto {
  @ApiProperty() @IsUUID() projectId: string;
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional() @IsOptional() @IsObject() schemaJson?: Record<string, unknown>;
  @ApiPropertyOptional() @IsOptional() @IsString() storagePath?: string;
  @ApiPropertyOptional() @IsOptional() @IsIn(['bronze', 'silver', 'gold']) storageLayer?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() parentId?: string;
}

export class UpdateDatasetDto {
  @ApiPropertyOptional() @IsOptional() @IsObject() schemaJson?: Record<string, unknown>;
  @ApiPropertyOptional() @IsOptional() @IsString() storagePath?: string;
  @ApiPropertyOptional() @IsOptional() @IsIn(['bronze', 'silver', 'gold']) storageLayer?: string;
  @ApiPropertyOptional() @IsOptional() @IsIn(['registered', 'ingested', 'profiled', 'transformed', 'published']) lifecycle?: string;
  @ApiPropertyOptional() @IsOptional() rowCount?: number;
}

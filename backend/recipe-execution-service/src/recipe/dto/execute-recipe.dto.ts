import { IsString, IsIn, IsOptional, IsUUID, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ExecuteRecipeDto {
  @ApiProperty({ enum: ['sql', 'python', 'pyspark', 'deduplicate', 'normalize'] })
  @IsIn(['sql', 'python', 'pyspark', 'deduplicate', 'normalize'])
  recipeType: string;

  @ApiPropertyOptional({ description: 'SQL code for sql recipe type' })
  @IsOptional() @IsString()
  sql?: string;

  @ApiPropertyOptional({ description: 'Python/PySpark code' })
  @IsOptional() @IsString()
  code?: string;

  @ApiProperty({ description: 'Source dataset ID' })
  @IsUUID()
  sourceDatasetId: string;

  @ApiProperty({ description: 'Output dataset ID (will be created/updated)' })
  @IsUUID()
  outputDatasetId: string;

  @ApiProperty() @IsUUID() projectId: string;

  @ApiPropertyOptional({ description: 'Extra recipe-specific config' })
  @IsOptional() @IsObject()
  config?: Record<string, unknown>;
}

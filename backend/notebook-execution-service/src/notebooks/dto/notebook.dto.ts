import { IsString, IsOptional, IsUUID, IsArray } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateNotebookDto {
  @ApiProperty() @IsUUID() projectId: string;
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() cells?: unknown[];
}

export class UpdateNotebookDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() cells?: unknown[];
}

export class ExecuteCellDto {
  @ApiProperty({ description: 'Cell type: code, pyspark, markdown' }) @IsString() cellType: string;
  @ApiProperty() @IsString() source: string;
}

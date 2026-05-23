import { Controller, Get, Post, Delete, Param, Body, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { IsString, IsOptional, IsIn, IsArray } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { SearchService } from '../search/search.service';
import { TagsService } from '../tags/tags.service';
import { ok } from '@udp/sdk';

class AddTagDto {
  @ApiProperty() @IsString() tag: string;
  @ApiPropertyOptional({ enum: ['PII', 'SENSITIVE', 'PUBLIC', 'INTERNAL'] })
  @IsOptional() @IsIn(['PII', 'SENSITIVE', 'PUBLIC', 'INTERNAL'])
  classification?: string;
}

class ClassifyPiiDto {
  @ApiProperty({ type: [String] }) @IsArray() columns: string[];
}

@ApiTags('catalog')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('catalog')
export class CatalogController {
  constructor(
    private readonly search: SearchService,
    private readonly tags: TagsService,
  ) {}

  @Get('search')
  @ApiOperation({ summary: 'Search datasets by name, tags, or description' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  async search(
    @Request() req: any,
    @Query('q') q = '',
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    return ok(await this.search.search(req.user.orgId, q, Number(page), Number(pageSize)));
  }

  @Get('datasets/:datasetId/tags')
  async listTags(@Request() req: any, @Param('datasetId') datasetId: string) {
    return ok(await this.tags.listTags(req.user.orgId, datasetId));
  }

  @Post('datasets/:datasetId/tags')
  @ApiOperation({ summary: 'Add a tag or classification to a dataset' })
  async addTag(
    @Request() req: any,
    @Param('datasetId') datasetId: string,
    @Body() dto: AddTagDto,
  ) {
    return ok(await this.tags.addTag(req.user.orgId, datasetId, req.user.sub, dto.tag, dto.classification));
  }

  @Delete('datasets/:datasetId/tags/:tag')
  async removeTag(@Request() req: any, @Param('datasetId') datasetId: string, @Param('tag') tag: string) {
    await this.tags.removeTag(req.user.orgId, datasetId, tag);
    return ok({ removed: true });
  }

  @Post('datasets/:datasetId/classify-pii')
  @ApiOperation({ summary: 'Mark specific columns as PII' })
  async classifyPii(
    @Request() req: any,
    @Param('datasetId') datasetId: string,
    @Body() dto: ClassifyPiiDto,
  ) {
    return ok(await this.tags.classifyPii(req.user.orgId, datasetId, req.user.sub, dto.columns));
  }
}

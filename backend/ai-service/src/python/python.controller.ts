import { Controller, Post, Body, Res, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AI_PROVIDER } from '../provider/provider.module';
import { AiProvider } from '../provider/provider.interface';
import { ColumnSchema, ProfileSummary } from '@udp/types';

interface GeneratePythonDto {
  intent: string;
  datasetName: string;
  storagePath: string;
  columns: ColumnSchema[];
  profile?: Partial<ProfileSummary>;
}

const PYTHON_SYSTEM = `You are an expert PySpark and Python developer for a data engineering platform.
The SparkSession is already available as \`spark\`. DataFrames use Delta format on MinIO (s3a:// paths).
Generate ONLY executable Python/PySpark code — no markdown fences, no explanations.
Always load data with: df = spark.read.format("delta").load("<storagePath>")`;

@ApiTags('ai/python')
@Controller('ai/python')
export class PythonController {
  constructor(@Inject(AI_PROVIDER) private readonly ai: AiProvider) {}

  @Post('generate')
  async generate(@Body() dto: GeneratePythonDto, @Res() res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const colList = dto.columns.map((c) => `  - ${c.name} (${c.type})`).join('\n');
    const missingInfo = dto.profile?.missingByColumn
      ? `Missing values: ${JSON.stringify(dto.profile.missingByColumn)}`
      : '';

    const userPrompt = `Dataset: "${dto.datasetName}" at ${dto.storagePath}
Columns:\n${colList}
${missingInfo}

User intent: "${dto.intent}"

Generate PySpark code. Load the dataset with:
  df = spark.read.format("delta").load("${dto.storagePath}")`;

    for await (const chunk of this.ai.stream(PYTHON_SYSTEM, userPrompt, 4096)) {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    }
    res.write('data: [DONE]\n\n');
    res.end();
  }
}

import { Controller, Post, Body, Res, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AI_PROVIDER } from '../provider/provider.module';
import { AiProvider } from '../provider/provider.interface';
import { ColumnSchema } from '@udp/types';

interface GenerateSqlDto {
  intent: string;
  datasets: Array<{ name: string; columns: ColumnSchema[] }>;
}

interface ExplainSqlDto {
  sql: string;
}

const SQL_SYSTEM = `You are an expert SQL analyst. Generate optimized, valid SQL for ClickHouse dialect.
Respond with ONLY the SQL query — no markdown fences, no explanations.`;

const EXPLAIN_SYSTEM = `You are a SQL expert. Explain what the provided SQL query does in plain English.
Be concise: 2-4 sentences covering what data it retrieves, any filters, joins, and aggregations.`;

@ApiTags('ai/sql')
@Controller('ai/sql')
export class SqlController {
  constructor(@Inject(AI_PROVIDER) private readonly ai: AiProvider) {}

  @Post('generate')
  async generate(@Body() dto: GenerateSqlDto) {
    const schemaContext = dto.datasets
      .map((d) => `Table: ${d.name}\nColumns:\n${d.columns.map((c) => `  - ${c.name} (${c.type}${c.nullable ? ', nullable' : ''})`).join('\n')}`)
      .join('\n\n');
    const userPrompt = `Available datasets:\n\n${schemaContext}\n\nUser intent: "${dto.intent}"\n\nGenerate a SQL query.`;
    const sql = await this.ai.generate(SQL_SYSTEM, userPrompt, 1024);
    return { sql };
  }

  @Post('explain')
  async explain(@Body() dto: ExplainSqlDto, @Res() res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const userPrompt = `Explain this SQL query:\n\`\`\`sql\n${dto.sql}\n\`\`\``;
    for await (const chunk of this.ai.stream(EXPLAIN_SYSTEM, userPrompt, 512)) {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    }
    res.write('data: [DONE]\n\n');
    res.end();
  }
}

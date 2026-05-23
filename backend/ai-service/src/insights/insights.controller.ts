import { Controller, Post, Body, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AI_PROVIDER } from '../provider/provider.module';
import { AiProvider } from '../provider/provider.interface';
import { ProfileSummary, AiInsight } from '@udp/types';

interface InsightsDto {
  datasetName: string;
  rowCount: number;
  columnCount: number;
  profile: ProfileSummary;
}

const INSIGHTS_SYSTEM = `You are a data analyst AI. Analyze the dataset profile and return a JSON array of insight objects.
Each insight has: { type: "quality"|"pattern"|"anomaly"|"recommendation", severity: "info"|"warning"|"critical", column?: string, message: string, recommendation: string }
Respond with ONLY a valid JSON array — no markdown, no explanation.`;

@ApiTags('ai/insights')
@Controller('ai/insights')
export class InsightsController {
  constructor(@Inject(AI_PROVIDER) private readonly ai: AiProvider) {}

  @Post()
  async insights(@Body() dto: InsightsDto): Promise<{ insights: AiInsight[] }> {
    const colProfiles = Object.entries(dto.profile.missingByColumn)
      .map(([col, missing]) => `  ${col}: ${missing} missing`)
      .join('\n');

    const topCorr = dto.profile.correlations
      .slice(0, 5)
      .map((c) => `  ${c.left} × ${c.right}: ${c.value.toFixed(2)}`)
      .join('\n');

    const userPrompt = `Dataset: "${dto.datasetName}" (${dto.rowCount} rows, ${dto.columnCount} columns)

Missing values per column:
${colProfiles || '  (none)'}

Top correlations:
${topCorr || '  (none)'}

Identify data quality issues, patterns, and recommendations.`;

    const raw = await this.ai.generate(INSIGHTS_SYSTEM, userPrompt, 2048);
    try {
      const insights = JSON.parse(raw) as AiInsight[];
      return { insights };
    } catch {
      return { insights: [{ type: 'recommendation', severity: 'info', message: raw, recommendation: '' }] };
    }
  }
}

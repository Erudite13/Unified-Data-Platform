import { Controller, Post, Body, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AI_PROVIDER } from '../provider/provider.module';
import { AiProvider } from '../provider/provider.interface';
import { FlowNode, FlowEdge, AiPipelineSuggestion } from '@udp/types';

interface PipelineSuggestDto {
  projectName: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  lastProfile?: { rowCount?: number; missingByColumn?: Record<string, number> };
}

const PIPELINE_SYSTEM = `You are a data pipeline architect. Given a current DAG state, suggest the most useful next step.
Respond with ONLY valid JSON: { nodeType: "recipe"|"notebook"|"dataset", recipeType?: string, title: string, reason: string, configHints: {} }
No markdown, no explanation.`;

@ApiTags('ai/pipeline')
@Controller('ai/pipeline')
export class PipelineController {
  constructor(@Inject(AI_PROVIDER) private readonly ai: AiProvider) {}

  @Post('suggest')
  async suggest(@Body() dto: PipelineSuggestDto): Promise<{ suggestion: AiPipelineSuggestion }> {
    const nodeList = dto.nodes.map((n) => `  - ${n.type} "${(n.data as any).name ?? n.id}"`).join('\n');
    const edgeList = dto.edges.map((e) => `  ${e.source} → ${e.target}`).join('\n');
    const profileInfo = dto.lastProfile
      ? `Last output: ${dto.lastProfile.rowCount ?? '?'} rows, missing: ${JSON.stringify(dto.lastProfile.missingByColumn ?? {})}`
      : 'No profile available yet.';

    const userPrompt = `Project: "${dto.projectName}"

Current nodes:\n${nodeList || '  (empty)'}
Edges:\n${edgeList || '  (none)'}
${profileInfo}

What should be the next node in this pipeline?`;

    const raw = await this.ai.generate(PIPELINE_SYSTEM, userPrompt, 512);
    try {
      return { suggestion: JSON.parse(raw) as AiPipelineSuggestion };
    } catch {
      return { suggestion: { nodeType: 'recipe', title: 'Next step', reason: raw, configHints: {} } };
    }
  }
}

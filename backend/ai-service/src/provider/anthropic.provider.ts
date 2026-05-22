import Anthropic from '@anthropic-ai/sdk';
import { AiProvider } from './provider.interface';

const FAST_MODEL   = 'claude-haiku-4-5-20251001';
const SMART_MODEL  = 'claude-sonnet-4-6';

export class AnthropicProvider implements AiProvider {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }

  async generate(systemPrompt: string, userPrompt: string, maxTokens = 1024): Promise<string> {
    const msg = await this.client.messages.create({
      model: FAST_MODEL,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });
    return (msg.content[0] as { type: string; text: string }).text;
  }

  async *stream(systemPrompt: string, userPrompt: string, maxTokens = 4096): AsyncGenerator<string> {
    const stream = this.client.messages.stream({
      model: SMART_MODEL,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });
    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        yield event.delta.text;
      }
    }
  }
}

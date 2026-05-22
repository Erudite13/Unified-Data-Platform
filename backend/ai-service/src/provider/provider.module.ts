import { Module } from '@nestjs/common';
import { AnthropicProvider } from './anthropic.provider';
import { OpenAiProvider } from './openai.provider';
import { AiProvider } from './provider.interface';

export const AI_PROVIDER = 'AI_PROVIDER';

@Module({
  providers: [
    {
      provide: AI_PROVIDER,
      useFactory: (): AiProvider => {
        const p = process.env.AI_PROVIDER ?? 'anthropic';
        if (p === 'openai' && process.env.OPENAI_API_KEY) return new OpenAiProvider();
        if (process.env.ANTHROPIC_API_KEY) return new AnthropicProvider();
        // graceful fallback if no keys configured
        return new OpenAiProvider();
      },
    },
  ],
  exports: [AI_PROVIDER],
})
export class ProviderModule {}

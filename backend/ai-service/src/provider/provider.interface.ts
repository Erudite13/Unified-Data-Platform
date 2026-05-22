export interface AiProvider {
  generate(systemPrompt: string, userPrompt: string, maxTokens?: number): Promise<string>;
  stream(systemPrompt: string, userPrompt: string, maxTokens?: number): AsyncGenerator<string>;
}

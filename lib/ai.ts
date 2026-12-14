import Anthropic from '@anthropic-ai/sdk';

let client: Anthropic | null = null;

export function isAIEnabled(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export function getAIClient(): Anthropic | null {
  if (!isAIEnabled()) return null;
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

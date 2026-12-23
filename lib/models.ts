import { google } from '@ai-sdk/google';
import { openai } from '@ai-sdk/openai';

export type ModelChoice = 'google' | 'openai';
export const modelChoices: ModelChoice[] = ['google', 'openai'];

export function resolveModel(choice: ModelChoice) {
  if (choice === 'google') {
    const id = process.env.GOOGLE_MODEL;
    if (!id || !process.env.GOOGLE_GENERATIVE_AI_API_KEY) return null;
    return google(id);
  }
  const id = process.env.OPENAI_MODEL;
  if (!id || !process.env.OPENAI_API_KEY) return null;
  return openai(id);
}

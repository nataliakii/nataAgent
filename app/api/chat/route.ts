import { google } from '@ai-sdk/google';
import { convertToModelMessages, stepCountIs, streamText, tool, type UIMessage } from 'ai';
import { z } from 'zod';

export const runtime = 'nodejs';

const requestSchema = z.object({
  messages: z.array(z.custom<UIMessage>()).min(1).max(40),
});

export async function POST(request: Request) {
  const modelId = process.env.GOOGLE_MODEL;
  if (!modelId || !process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return Response.json({ error: 'Set GOOGLE_MODEL and GOOGLE_GENERATIVE_AI_API_KEY on the server.' }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ error: 'Expected JSON body.' }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success || JSON.stringify(raw).length > 100_000) {
    return Response.json({ error: 'Invalid or oversized chat request.' }, { status: 400 });
  }

  try {
    const result = streamText({
      model: google(modelId),
      system: 'You are nataAgent, a helpful assistant. Use available tools only when they help. Never claim to have taken actions you did not take.',
      messages: await convertToModelMessages(parsed.data.messages),
      maxOutputTokens: 1500,
      stopWhen: stepCountIs(5),
      tools: {
        currentTime: tool({
          description: 'Get the current UTC time.',
          inputSchema: z.object({}),
          execute: async () => ({ utc: new Date().toISOString() }),
        }),
      },
    });
    return result.toUIMessageStreamResponse();
  } catch {
    return Response.json({ error: 'Failed to prepare AI request.' }, { status: 500 });
  }
}

import { convertToModelMessages, stepCountIs, streamText, tool, type UIMessage } from 'ai';
import { z } from 'zod';
import { verifyUser } from '../../../lib/auth';
import { resolveModel } from '../../../lib/models';

export const runtime = 'nodejs';

const requestSchema = z.object({
  messages: z.array(z.custom<UIMessage>()).min(1).max(40),
  modelChoice: z.enum(['google', 'openai']).default('google'),
});

export async function POST(request: Request) {
  // A publicly deployed endpoint without login could incur unlimited API charges.
  if ((!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) && process.env.NODE_ENV === 'production') {
    return Response.json({ error: 'Supabase authentication must be configured in production.' }, { status: 503 });
  }
  if (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    const identity = await verifyUser(request);
    if (!identity) return Response.json({ error: 'Please sign in first.' }, { status: 401 });
  }

  let raw: unknown;
  try { raw = await request.json(); }
  catch { return Response.json({ error: 'Expected JSON body.' }, { status: 400 }); }
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success || JSON.stringify(raw).length > 100_000) {
    return Response.json({ error: 'Invalid or oversized chat request.' }, { status: 400 });
  }

  // Charge one request against the authenticated user's daily quota before
  // sending any content to a paid provider. Fail closed if RPC is unavailable.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    const identity = await verifyUser(request);
    if (!identity) return Response.json({ error: 'Please sign in first.' }, { status: 401 });
    const { data: allowed, error: quotaError } = await identity.supabase.rpc('consume_chat_quota');
    if (quotaError) return Response.json({ error: 'Chat quota service is unavailable.' }, { status: 503 });
    if (allowed !== true) return Response.json({ error: 'Daily request limit reached.' }, { status: 429 });
  }

  const model = resolveModel(parsed.data.modelChoice);
  if (!model) return Response.json({ error: 'Selected model is not configured on server.' }, { status: 503 });

  try {
    const result = streamText({
      model,
      system: 'You are nataAgent, a helpful assistant. Use only permitted tools. Never claim to have taken actions you did not take.',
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

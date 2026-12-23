# nataAgent

Universal AI assistant, under active development. TypeScript, Next.js 16, Vercel AI SDK, optional Google / OpenAI model choices, Supabase Auth and PostgreSQL conversation persistence.

## Setup

Requires Node.js 20.9+, npm, and keys from the providers you choose.

```bash
npm install
cp .env.example .env.local
# Add the model key and model ID in .env.local
npm run typecheck
npm run build
npm run dev
```

Open http://localhost:3000.

## Supabase setup

1. Create a Supabase project.
2. Run both SQL files from `supabase/migrations/` in filename order using the Supabase SQL editor. The second migration installs an atomic quota function.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
4. Enable Email OTP / magic link sign-in in Supabase Auth and configure your site URL and redirect allowlist.
5. Sign in from the app. Each signed-in user can only read/write their own conversations via RLS.

Without Supabase configuration you can run a **local development demo only**. The production API refuses anonymous requests if Supabase is absent.

## Features in this PR

- Google or OpenAI model selector (only configured provider IDs work)
- Email OTP sign-in and sign-out using Supabase
- Conversation list, new conversation, autosave of completed responses
- Row-level security ensuring per-user conversation isolation
- Authenticated AI API requests when Supabase configured
- Five-step tool loop with read-only UTC clock
- CI typecheck/build

## Known limitations and security

- **Development preview; do not deploy publicly yet.** Authenticated accounts are limited to 30 LLM requests per UTC day via an atomic Supabase RPC. This is **not** a dollar-denominated spending limit: token usage and provider billing limits are not yet integrated. Users can still incur API charges.
- No live API integration test without your credentials.
- No embeddings, pgvector memory, background jobs, or subagents yet.
- Saved conversations are limited to approx. 500KB each.
- Do not use the `service_role` key in browser code or commit secrets.
- Model selection supports only provider/model IDs provided in server environment.

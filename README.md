# nataAgent

Phase 1 of a TypeScript-based personal AI assistant. The current MVP is a **streaming chat** using the Vercel AI SDK, a configurable Google model, and a read-only UTC clock tool. The agent loop is capped at five model steps per request.

## Requirements

- Node.js 20.9 or later
- An API key from Google AI Studio and an available Google model ID

## Local setup

```bash
npm install
cp .env.example .env.local
# Fill in GOOGLE_GENERATIVE_AI_API_KEY and GOOGLE_MODEL in .env.local
npm run dev
```

Open http://localhost:3000.

## Checks

```bash
npm run typecheck
npm run build
```

## Current limitations

This is **development-only**: no authentication, durable history, usage metering, hard monthly spend cap, database, rate limiting, or multi-model routing yet. Do **not** deploy this API publicly before authentication, abuse protection, and spending limits are implemented. The API key must be stored server-side only. Live model calls require your own credentials and were not exercised when creating this PR.

## Planned stages

1. Chat and streaming
2. Authentication and PostgreSQL conversation persistence
3. Model router, tool registry and real execution controls
4. Retrieval, embeddings and memory (pgvector)
5. Scheduling, background runs, subagents and cost controls

The platform is not an independently trained model; it orchestrates third-party or local LLMs.

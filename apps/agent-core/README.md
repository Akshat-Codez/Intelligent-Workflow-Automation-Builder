# Process Workflow Engine (`apps/agent-core`)

Complete **Agents + Engine + pgvector RAG + Workflow Execution** backend inside `apps/agent-core/`.

## Quick Setup
1. Copy `.env.example` to `.env.local` and fill in `GEMINI_API_KEY` (default, uses `gemini-2.5-flash` + `gemini-embedding-001` at 1536 dims), `NEXT_PUBLIC_SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`. (`OPENAI_API_KEY` is also supported as an optional fallback.)
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in **Supabase -> SQL Editor**.
3. Run offline engine + execution + RAG chunker tests:
   ```bash
   npx tsx scripts/test-engine.ts
   ```
4. Run an offline workflow execution demo (e.g. `$750` pauses for manager approval, then approves & finishes):
   ```bash
   npx tsx scripts/run-execution.ts 750 approve
   npx tsx scripts/run-execution.ts 200
   ```
5. Seed sample company policies into the RAG knowledge base:
   ```bash
   npx tsx --env-file=.env.local scripts/seed-rag.ts
   ```
6. Run the AI agent pipeline CLI samples:
   ```bash
   npx tsx --env-file=.env.local scripts/run-pipeline.ts decision
   ```
7. Start the HTTP API server:
   ```bash
   npm run dev
   ```

## API Contracts (for Frontend & Backend Teammates)

### 1. Workflow Agent Pipeline
- `GET /api/health` -> service & environment readiness (`{ ok, service, ready, env, timestamp }`)
- `POST /api/workflows/generate`
  - Body: `{ "text": string (20-5000 chars), "category"?: string, "useRag"?: boolean }`
  - Returns: `{ runId, status, workflow, openQuestions, assumptions, retrievedPolicies, usage, errors }`
- `GET /api/runs?status=...` -> list of recent runs (`id, status, workflow_name, input_text, created_at`)
- `GET /api/runs/[id]` -> `{ run, traces }` (`rag`, `planner`, `builder`, `validator`, `simulator`, `orchestrator`, `human`, `executor`)
- `POST /api/runs/[id]/decision` -> `{ decision: "approve" | "reject", edits?, reason? }` (stores structural `diff` in traces when edited)
- `POST /api/runs/[id]/publish` -> publishes an `approved` run

### 2. Workflow Execution Engine
- `POST /api/runs/[id]/execute` -> `{ input?: Record<string, unknown>, branchOverrides?: Record<string, string> }` -> `{ execution, pendingApproval }`
- `GET /api/executions/[id]` -> `{ execution, approvals }`
- `POST /api/executions/[id]/approve` -> `{ decision: "approve" | "reject", comment? }` -> resumes execution & returns `{ execution, pendingApproval }`

### 3. RAG Policy Store (`pgvector`)
- `POST /api/rag/documents` -> `{ title, content, category?, source?, metadata? }` (chunks + embeds with `gemini-embedding-001` @ 1536 dims)
- `GET /api/rag/documents` -> lists ingested policy docs
- `DELETE /api/rag/documents/[id]` -> deletes document & cascading chunks
- `POST /api/rag/search` -> `{ query, topK?, threshold?, category? }` -> `{ matches, formattedContext, warning? }`

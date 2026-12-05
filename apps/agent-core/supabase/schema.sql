-- Run this in Supabase -> SQL Editor -> New query
-- Includes Agent Core, pgvector RAG policy store, and Workflow Execution tables

create extension if not exists vector with schema extensions;

-- 1. Agent Core: Workflow Runs & Traces
create table if not exists workflow_runs (
  id uuid primary key default gen_random_uuid(),
  input_text text not null,
  status text not null default 'running' check (status in
    ('running','needs_review','failed_needs_human','approved','rejected','published')),
  workflow jsonb,
  open_questions jsonb not null default '[]',
  assumptions jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table if not exists agent_core_traces (
  id bigint generated always as identity primary key,
  run_id uuid not null references workflow_runs(id) on delete cascade,
  agent text not null,
  event text not null,
  attempt int not null default 1,
  payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_agent_core_traces_run_id on agent_core_traces (run_id, id);

-- 2. RAG Knowledge Base: Company Policies, SOPs & Rules
create table if not exists policy_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'general',
  source text not null default 'manual',
  content text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists policy_chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references policy_documents(id) on delete cascade,
  chunk_index int not null,
  content text not null,
  embedding extensions.vector(1536) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_policy_chunks_document_id on policy_chunks (document_id);
create index if not exists idx_policy_chunks_embedding
  on policy_chunks using hnsw (embedding extensions.vector_cosine_ops);

-- Semantic search RPC used by lib/rag/retrieve.ts
create or replace function match_policy_chunks (
  query_embedding extensions.vector(1536),
  match_threshold float default 0.30,
  match_count int default 5,
  filter_category text default null
)
returns table (
  id bigint,
  document_id uuid,
  document_title text,
  category text,
  content text,
  similarity float
)
language sql stable
set search_path = public, extensions
as $$
  select
    pc.id,
    pc.document_id,
    pd.title as document_title,
    pd.category,
    pc.content,
    1 - (pc.embedding <=> query_embedding) as similarity
  from policy_chunks pc
  join policy_documents pd on pd.id = pc.document_id
  where (filter_category is null or pd.category = filter_category)
    and 1 - (pc.embedding <=> query_embedding) >= match_threshold
  order by pc.embedding <=> query_embedding
  limit match_count;
$$;

-- 3. Workflow Execution Engine & Runtime Human Approvals
create table if not exists workflow_executions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references workflow_runs(id) on delete cascade,
  status text not null default 'running' check (status in
    ('running','waiting_approval','completed','rejected','failed')),
  current_node_id text,
  context jsonb not null default '{}',
  history jsonb not null default '[]',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workflow_executions_run_id on workflow_executions (run_id, created_at desc);

create table if not exists execution_approvals (
  id uuid primary key default gen_random_uuid(),
  execution_id uuid not null references workflow_executions(id) on delete cascade,
  node_id text not null,
  role text not null,
  rule text,
  summary text not null,
  decision text not null default 'pending' check (decision in ('pending','approved','rejected')),
  comment text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_execution_approvals_exec_id on execution_approvals (execution_id, created_at desc);

-- Server-only access via SUPABASE_SERVICE_ROLE_KEY
alter table workflow_runs enable row level security;
alter table agent_core_traces enable row level security;
alter table policy_documents enable row level security;
alter table policy_chunks enable row level security;
alter table workflow_executions enable row level security;
alter table execution_approvals enable row level security;

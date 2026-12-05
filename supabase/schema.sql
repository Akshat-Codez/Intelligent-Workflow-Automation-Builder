create table if not exists workflows (
  id uuid primary key default gen_random_uuid(),
  definition jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists submissions (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references workflows(id) on delete cascade,
  data jsonb not null,
  current_step text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  has_rejection boolean not null default false,
  submitted_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_submissions_submitted_by
  on submissions (submitted_by);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions(id) on delete cascade,
  event text not null,
  created_at timestamptz not null default now()
);

create table if not exists agent_traces (
  id uuid primary key default gen_random_uuid(),
  run_id text not null,
  agent text not null,
  action text not null,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table workflows enable row level security;
alter table submissions enable row level security;
alter table audit_logs enable row level security;
alter table agent_traces enable row level security;

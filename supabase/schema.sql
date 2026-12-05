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

create table if not exists employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  role text not null,
  department text not null,
  level text not null,
  created_at timestamptz not null default now()
);

alter table employees enable row level security;
grant all on table employees to service_role;

insert into employees (name, email, role, department, level) values
  ('Aarav Sharma', 'aarav.sharma@northstar.local', 'Backend Engineer', 'Engineering', 'L4'),
  ('Diya Patel', 'diya.patel@northstar.local', 'Staff Engineer', 'Engineering', 'L5'),
  ('Rohan Mehta', 'rohan.mehta@northstar.local', 'Engineering Manager', 'Engineering', 'Manager'),
  ('Ananya Iyer', 'ananya.iyer@northstar.local', 'Product Designer', 'Product Design', 'L4'),
  ('Kabir Nair', 'kabir.nair@northstar.local', 'Lead Designer', 'Product Design', 'L5'),
  ('Meera Rao', 'meera.rao@northstar.local', 'Operations Lead', 'Operations', 'Manager')
on conflict (email) do nothing;

create table if not exists meeting_drafts (
  id uuid primary key default gen_random_uuid(),
  date text not null,
  time text not null,
  participants jsonb not null,
  subject text not null,
  body text not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'partial_failure', 'failed')),
  delivery_results jsonb not null default '[]'::jsonb,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table meeting_drafts enable row level security;
grant all on table meeting_drafts to service_role;

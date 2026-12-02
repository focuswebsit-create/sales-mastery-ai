-- Sales Mastery AI — multi-tenant schema with Row Level Security.
-- Tenant context is set per transaction:  set_config('app.org_id', ..., true),
-- set_config('app.user_id', ..., true), set_config('app.is_super', 'true'|'false', true)
-- and the transaction switches to the non-privileged role "smai_rls".

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'smai_rls') then
    create role smai_rls nologin;
  end if;
end $$;

create or replace function app_org() returns uuid language sql stable as
$$ select nullif(current_setting('app.org_id', true), '')::uuid $$;
create or replace function app_uid() returns uuid language sql stable as
$$ select nullif(current_setting('app.user_id', true), '')::uuid $$;
create or replace function app_is_super() returns boolean language sql stable as
$$ select coalesce(current_setting('app.is_super', true), 'false') = 'true' $$;

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text not null default 'auto',
  products text not null default '',
  customer_types text not null default '',
  sales_process text not null default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references organizations(id) on delete cascade,
  team_id uuid references teams(id) on delete set null,
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null check (role in ('super_admin','company_admin','sales_manager','sales_rep')),
  xp integer not null default 0,
  streak integer not null default 0,
  last_active_date date,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  email text not null,
  role text not null check (role in ('company_admin','sales_manager','sales_rep')),
  team_id uuid references teams(id) on delete set null,
  token text not null unique,
  created_by uuid references users(id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now()
);

create table if not exists simulations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  persona text not null,
  difficulty integer not null check (difficulty between 1 and 5),
  industry text not null,
  product text not null default '',
  objection_id text,
  mode text not null default 'chat' check (mode in ('chat','voice')),
  status text not null default 'active' check (status in ('active','completed','abandoned')),
  transcript jsonb not null default '[]',
  state jsonb not null default '{}',
  score integer,
  report jsonb,
  engine text not null default 'demo',
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists objection_attempts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  objection_id text not null,
  answer text not null,
  score integer not null,
  feedback jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists custom_questions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  data jsonb not null,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- org_id null = global quiz visible to every tenant (read only)
create table if not exists quizzes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references organizations(id) on delete cascade,
  title text not null,
  description text not null default '',
  question_ids jsonb not null default '[]',
  time_limit_sec integer,
  pass_score integer not null default 70,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  quiz_id uuid not null references quizzes(id) on delete cascade,
  answers jsonb not null default '{}',
  score integer,
  passed boolean,
  result jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists custom_scripts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  data jsonb not null,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists call_analyses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  title text not null,
  source text not null default 'transcript' check (source in ('transcript','audio')),
  transcript text not null,
  report jsonb not null,
  score integer not null,
  created_at timestamptz not null default now()
);

create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  assigned_by uuid references users(id) on delete set null,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('simulation','quiz','objection','script','content')),
  ref text not null,
  title text not null,
  due_date date,
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists achievements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  code text not null,
  earned_at timestamptz not null default now(),
  unique (user_id, code)
);

create table if not exists xp_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  amount integer not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists training_content (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  title text not null,
  body text not null,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists training_goals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  title text not null,
  metric text not null check (metric in ('avg_sim_score','quiz_pass_rate','sessions_per_week')),
  target integer not null,
  due_date date,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id bigserial primary key,
  org_id uuid references organizations(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  action text not null,
  entity text,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists usage_counters (
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  day date not null default current_date,
  ai_calls integer not null default 0,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(10,4) not null default 0,
  primary key (user_id, day)
);

-- System-only table (no grant to smai_rls): shared login/registration rate limiting
create table if not exists auth_attempts (
  id bigserial primary key,
  key text not null,
  ok boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_auth_attempts_key on auth_attempts(key, created_at desc);

create index if not exists idx_users_org on users(org_id);
create index if not exists idx_sim_user on simulations(org_id, user_id, created_at desc);
create index if not exists idx_quiz_att_user on quiz_attempts(org_id, user_id);
create index if not exists idx_obj_att_user on objection_attempts(org_id, user_id);
create index if not exists idx_assign_user on assignments(org_id, user_id, status);
create index if not exists idx_xp_user on xp_events(org_id, user_id, created_at);
create index if not exists idx_audit_org on audit_log(org_id, created_at desc);

-- ---------- Row Level Security ----------
do $$
declare t text;
begin
  foreach t in array array['teams','invitations','simulations','objection_attempts','custom_questions',
    'quiz_attempts','custom_scripts','call_analyses','assignments','achievements','xp_events',
    'training_content','training_goals','audit_log','usage_counters']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists tenant_isolation on %I', t);
    execute format('create policy tenant_isolation on %I using (app_is_super() or org_id = app_org()) with check (app_is_super() or org_id = app_org())', t);
    execute format('grant select, insert, update, delete on %I to smai_rls', t);
  end loop;
end $$;

alter table organizations enable row level security;
drop policy if exists org_isolation on organizations;
create policy org_isolation on organizations using (app_is_super() or id = app_org()) with check (app_is_super() or id = app_org());
grant select, update on organizations to smai_rls;

alter table users enable row level security;
drop policy if exists user_isolation on users;
create policy user_isolation on users using (app_is_super() or org_id = app_org()) with check (app_is_super() or org_id = app_org());
revoke update on users from smai_rls;
grant select, insert on users to smai_rls;
-- smai_rls may only update non-credential columns; email, password_hash and org_id are changed only by privileged code
grant update (team_id, role, is_active, xp, streak, last_active_date, name) on users to smai_rls;

alter table quizzes enable row level security;
drop policy if exists quiz_read on quizzes;
drop policy if exists quiz_write on quizzes;
create policy quiz_read on quizzes for select using (org_id is null or app_is_super() or org_id = app_org());
create policy quiz_write on quizzes for all using (app_is_super() or org_id = app_org()) with check (app_is_super() or org_id = app_org());
grant select, insert, update, delete on quizzes to smai_rls;

grant usage on sequence audit_log_id_seq to smai_rls;
grant execute on function app_org(), app_uid(), app_is_super() to smai_rls;
do $$ begin execute format('grant usage on schema %I to smai_rls', current_schema()); end $$;

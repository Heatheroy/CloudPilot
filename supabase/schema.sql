-- CloudPilot 新项目初始化。由 Node 后端校验 Auth0 或访客身份并按 user_id 过滤。
begin;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  title text not null default '未命名方案',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_user_id_idx on public.projects(user_id);

alter table public.projects enable row level security;

-- 价格目录表：保存带版本的价格快照，支持后台更新
create table if not exists public.price_catalog (
  id bigint generated always as identity primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.price_catalog enable row level security;

-- 禁止浏览器角色直连。仅为后端开放当前接口所需操作。
revoke all privileges on table public.projects, public.price_catalog from public, anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.projects to service_role;
grant select, insert on table public.price_catalog to service_role;

commit;

select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('projects','price_catalog')
order by tablename;

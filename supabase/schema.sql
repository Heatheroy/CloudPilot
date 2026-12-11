-- CloudPilot 数据库结构
-- 在 Supabase SQL Editor 中执行本文件即可建表。

-- 方案表：每个用户只能访问自己的记录（RLS 强制隔离）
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

-- 如果你使用 service role key 在后端访问，RLS 会被绕过；
-- 以下策略为「未来前端直连 Supabase」预留，按 user_id claim 隔离。
drop policy if exists "Users can read own projects" on public.projects;
create policy "Users can read own projects"
  on public.projects for select
  using (user_id = auth.uid()::text);

drop policy if exists "Users can insert own projects" on public.projects;
create policy "Users can insert own projects"
  on public.projects for insert
  with check (user_id = auth.uid()::text);

drop policy if exists "Users can update own projects" on public.projects;
create policy "Users can update own projects"
  on public.projects for update
  using (user_id = auth.uid()::text);

drop policy if exists "Users can delete own projects" on public.projects;
create policy "Users can delete own projects"
  on public.projects for delete
  using (user_id = auth.uid()::text);

-- 价格目录表：保存带版本的价格快照，支持后台更新
create table if not exists public.price_catalog (
  id bigint generated always as identity primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.price_catalog enable row level security;

-- 价格读取对所有认证用户开放
drop policy if exists "Authenticated users can read prices" on public.price_catalog;
create policy "Authenticated users can read prices"
  on public.price_catalog for select
  to authenticated
  using (true);

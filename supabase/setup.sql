-- =============================================================
-- 多端同步 · Supabase 初始化脚本
-- 在 Supabase 控制台 → SQL Editor 中整段执行即可
-- =============================================================

-- 1. 数据表：每个用户一行，存放完整 JSON 数据 + 更新时间戳
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at bigint not null default 0
);

-- 2. 开启行级安全（RLS）：只允许用户读写自己的数据行
alter table public.user_data enable row level security;

-- 2.1 授权：登录用户（authenticated）可通过 API 读写本表
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;

drop policy if exists "own_data_select" on public.user_data;
create policy "own_data_select" on public.user_data
  for select using (auth.uid() = user_id);

drop policy if exists "own_data_insert" on public.user_data;
create policy "own_data_insert" on public.user_data
  for insert with check (auth.uid() = user_id);

drop policy if exists "own_data_update" on public.user_data;
create policy "own_data_update" on public.user_data
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own_data_delete" on public.user_data;
create policy "own_data_delete" on public.user_data
  for delete using (auth.uid() = user_id);

-- 3. 将表加入实时（Realtime）发布，用于自动拉取他端变更（幂等：已加入则不重复）
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_data'
  ) then
    alter publication supabase_realtime add table public.user_data;
  end if;
end $$;

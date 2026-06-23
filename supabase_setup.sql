-- Supabase SQL Editor에 붙여넣고 실행하세요.

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete cascade not null,
  nickname text not null,
  mode text not null,
  parts text,
  total int not null,
  correct int not null,
  accuracy numeric not null,
  created_at timestamptz default now()
);

alter table public.scores enable row level security;

create policy "scores are viewable by everyone"
  on public.scores for select
  using (true);

create policy "users can insert their own scores"
  on public.scores for insert
  with check (auth.uid() = user_id);

-- 정답률 순위 조회 속도를 위한 인덱스
create index if not exists scores_accuracy_idx on public.scores (accuracy desc);

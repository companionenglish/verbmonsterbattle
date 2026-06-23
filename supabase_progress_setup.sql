-- Supabase SQL Editor에서 실행하세요 (내 기록 / 오답노트 / 포인트 / 마을 꾸미기 기능)

-- 1) 프로필 (포인트 보관)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null,
  points int not null default 0,
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;

create policy "users can view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- 2) 오답노트 (틀린 단어 누적, 동일 단어는 miss_count만 증가)
create table if not exists public.wrong_words (
  user_id uuid references auth.users on delete cascade,
  base text not null,
  meaning text not null,
  past text not null,
  pp text not null,
  miss_count int not null default 1,
  last_missed_at timestamptz default now(),
  primary key (user_id, base)
);
alter table public.wrong_words enable row level security;

create policy "users can view own wrong words" on public.wrong_words
  for select using (auth.uid() = user_id);

-- 3) 마을 꾸미기 아이템 배치
create table if not exists public.village_items (
  user_id uuid references auth.users on delete cascade,
  x int not null,
  y int not null,
  item text not null,
  placed_at timestamptz default now(),
  primary key (user_id, x, y)
);
alter table public.village_items enable row level security;

create policy "users manage own village" on public.village_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4) 포인트 증감 함수 (서버에서만 증감 가능, 잔액 음수 방지)
create or replace function public.add_points(p_delta int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  new_points int;
begin
  update public.profiles
  set points = points + p_delta
  where id = auth.uid() and points + p_delta >= 0
  returning points into new_points;

  if new_points is null then
    raise exception 'insufficient_points';
  end if;

  return new_points;
end;
$$;
grant execute on function public.add_points(int) to authenticated;

-- 5) 오답노트 누적 함수 (틀릴 때마다 miss_count + 1)
create or replace function public.bump_wrong_word(p_base text, p_meaning text, p_past text, p_pp text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.wrong_words (user_id, base, meaning, past, pp, miss_count, last_missed_at)
  values (auth.uid(), p_base, p_meaning, p_past, p_pp, 1, now())
  on conflict (user_id, base)
  do update set
    miss_count = wrong_words.miss_count + 1,
    last_missed_at = now(),
    meaning = excluded.meaning,
    past = excluded.past,
    pp = excluded.pp;
end;
$$;
grant execute on function public.bump_wrong_word(text, text, text, text) to authenticated;

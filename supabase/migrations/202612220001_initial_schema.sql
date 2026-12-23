-- Little Champion: family data model with role-aware row level security.
create extension if not exists pgcrypto with schema extensions;

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  parent_id uuid not null unique references auth.users(id) on delete cascade,
  child_join_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  display_name text not null,
  role text not null check (role in ('parent', 'child')),
  created_at timestamptz not null default now()
);

create table public.children (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  display_name text not null,
  grade text not null default 'Lớp 9',
  created_at timestamptz not null default now()
);

create table public.quests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_id uuid references public.children(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'growth' check (category in ('study', 'family', 'growth')),
  xp_reward integer not null default 10 check (xp_reward >= 0),
  coin_reward integer not null default 5 check (coin_reward >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.quest_submissions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  quest_id uuid references public.quests(id) on delete set null,
  title text not null,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  feedback text not null default ''
);

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  log_date date not null default current_date,
  learned text not null default '',
  helped text not null default '',
  mood text check (mood in ('happy', 'okay', 'sad')),
  created_at timestamptz not null default now(),
  unique (child_id, log_date)
);

create table public.school_records (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  subject text not null,
  test_date date not null default current_date,
  score numeric(4,2) not null check (score >= 0 and score <= 10),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  source_submission_id uuid unique references public.quest_submissions(id),
  xp_delta integer not null default 0,
  coin_delta integer not null default 0,
  reason text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (xp_delta <> 0 or coin_delta <> 0)
);

create index quests_family_active_idx on public.quests(family_id, active);
create index submissions_family_status_idx on public.quest_submissions(family_id, status, submitted_at desc);
create index school_records_family_date_idx on public.school_records(family_id, test_date desc);
create index transactions_child_created_idx on public.transactions(child_id, created_at desc);

create or replace function public.current_family_id()
returns uuid language sql stable security definer set search_path = public
as $$ select family_id from public.profiles where id = auth.uid() limit 1 $$;

create or replace function public.is_family_parent()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'parent') $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, extensions
as $$
declare
  new_family_id uuid;
  child_name text;
  account_role text;
begin
  account_role := coalesce(new.raw_user_meta_data ->> 'role', 'parent');
  child_name := coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), 'Tùng Dương');

  if account_role = 'child' then
    select id into new_family_id from public.families
      where lower(child_join_code) = lower(coalesce(new.raw_user_meta_data ->> 'family_code', ''));
    if new_family_id is null then
      raise exception 'Mã gia đình không hợp lệ';
    end if;
    insert into public.profiles(id, family_id, display_name, role)
      values (new.id, new_family_id, child_name, 'child');
    update public.children set auth_user_id = new.id, display_name = child_name
      where family_id = new_family_id and auth_user_id is null;
    if not found then
      insert into public.children(family_id, auth_user_id, display_name) values (new_family_id, new.id, child_name);
    end if;
  else
    insert into public.families(name, parent_id, child_join_code)
      values (coalesce(nullif(new.raw_user_meta_data ->> 'family_name', ''), 'Gia đình'), new.id,
        upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8))) returning id into new_family_id;
    insert into public.profiles(id, family_id, display_name, role)
      values (new.id, new_family_id, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), 'Anh Hoài'), 'parent');
    insert into public.children(family_id, display_name, grade)
      values (new_family_id, 'Tùng Dương', 'Lớp 9');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created_little_champion
  after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.award_approved_quest()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  quest_xp integer;
  quest_coins integer;
begin
  if old.status = 'pending' and new.status = 'approved' then
    select xp_reward, coin_reward into quest_xp, quest_coins
      from public.quests where id = new.quest_id and family_id = new.family_id;
    insert into public.transactions(family_id, child_id, source_submission_id, xp_delta, coin_delta, reason, created_by)
      values (new.family_id, new.child_id, new.id, coalesce(quest_xp, 10), coalesce(quest_coins, 5), 'Quest approved: ' || new.title, coalesce(new.reviewed_by, auth.uid()))
      on conflict (source_submission_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger award_quest_after_approval
  after update of status on public.quest_submissions for each row execute procedure public.award_approved_quest();

alter table public.families enable row level security;
alter table public.profiles enable row level security;
alter table public.children enable row level security;
alter table public.quests enable row level security;
alter table public.quest_submissions enable row level security;
alter table public.daily_logs enable row level security;
alter table public.school_records enable row level security;
alter table public.transactions enable row level security;

create policy "family members read own family" on public.families for select to authenticated
  using (id = public.current_family_id());
create policy "parent updates own family" on public.families for update to authenticated
  using (parent_id = auth.uid()) with check (parent_id = auth.uid());
create policy "members read family profiles" on public.profiles for select to authenticated
  using (family_id = public.current_family_id());
create policy "members read children" on public.children for select to authenticated
  using (family_id = public.current_family_id());
create policy "parent manages children" on public.children for all to authenticated
  using (family_id = public.current_family_id() and public.is_family_parent())
  with check (family_id = public.current_family_id() and public.is_family_parent());
create policy "members read quests" on public.quests for select to authenticated
  using (family_id = public.current_family_id());
create policy "parent manages quests" on public.quests for all to authenticated
  using (family_id = public.current_family_id() and public.is_family_parent())
  with check (family_id = public.current_family_id() and public.is_family_parent());
create policy "members read submissions" on public.quest_submissions for select to authenticated
  using (family_id = public.current_family_id());
create policy "child creates submissions" on public.quest_submissions for insert to authenticated
  with check (quest_submissions.family_id = public.current_family_id() and exists (
    select 1 from public.children c where c.id = quest_submissions.child_id and c.family_id = quest_submissions.family_id and c.auth_user_id = auth.uid()));
create policy "parent reviews submissions" on public.quest_submissions for update to authenticated
  using (family_id = public.current_family_id() and public.is_family_parent())
  with check (family_id = public.current_family_id() and public.is_family_parent());
create policy "members read journals" on public.daily_logs for select to authenticated
  using (family_id = public.current_family_id());
create policy "child writes journal" on public.daily_logs for insert to authenticated
  with check (daily_logs.family_id = public.current_family_id() and exists (
    select 1 from public.children c where c.id = daily_logs.child_id and c.family_id = daily_logs.family_id and c.auth_user_id = auth.uid()));
create policy "members read school records" on public.school_records for select to authenticated
  using (family_id = public.current_family_id());
create policy "child submits school records" on public.school_records for insert to authenticated
  with check (school_records.family_id = public.current_family_id() and exists (
    select 1 from public.children c where c.id = school_records.child_id and c.family_id = school_records.family_id and c.auth_user_id = auth.uid()));
create policy "parent reviews school records" on public.school_records for update to authenticated
  using (family_id = public.current_family_id() and public.is_family_parent())
  with check (family_id = public.current_family_id() and public.is_family_parent());
create policy "members read transactions" on public.transactions for select to authenticated
  using (family_id = public.current_family_id());
create policy "parent creates transactions" on public.transactions for insert to authenticated
  with check (family_id = public.current_family_id() and public.is_family_parent() and created_by = auth.uid());

grant usage on schema public to authenticated;
grant select, update on public.families to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.children, public.quests to authenticated;
grant select, insert, update on public.quest_submissions, public.school_records to authenticated;
grant select, insert on public.daily_logs to authenticated;
grant select, insert on public.transactions to authenticated;

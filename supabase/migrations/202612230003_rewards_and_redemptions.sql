-- Shared reward catalog, child proposals, parent approval, and idempotent coin deductions.
alter table public.transactions
  add column source_redemption_id uuid unique;

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_id uuid references public.children(id) on delete cascade,
  title text not null,
  description text not null default '',
  cost_coins integer not null check (cost_coins > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  suggested_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  reward_id uuid not null references public.rewards(id),
  cost_snapshot integer not null check (cost_snapshot > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  feedback text not null default ''
);

alter table public.transactions add constraint transactions_source_redemption_fk
  foreign key (source_redemption_id) references public.reward_redemptions(id);

create index rewards_family_status_idx on public.rewards(family_id, status, created_at desc);
create index redemptions_family_status_idx on public.reward_redemptions(family_id, status, requested_at desc);

alter table public.rewards enable row level security;
alter table public.reward_redemptions enable row level security;

create policy "members read family rewards" on public.rewards for select to authenticated
  using (family_id = public.current_family_id());
create policy "child proposes family reward" on public.rewards for insert to authenticated
  with check (rewards.family_id = public.current_family_id() and rewards.status = 'pending' and rewards.suggested_by = auth.uid() and exists (
    select 1 from public.children c where c.id = rewards.child_id and c.family_id = rewards.family_id and c.auth_user_id = auth.uid()));
create policy "parent creates approved reward" on public.rewards for insert to authenticated
  with check (rewards.family_id = public.current_family_id() and public.is_family_parent() and rewards.status = 'approved' and rewards.suggested_by = auth.uid());
create policy "parent reviews family rewards" on public.rewards for update to authenticated
  using (family_id = public.current_family_id() and public.is_family_parent())
  with check (family_id = public.current_family_id() and public.is_family_parent());

create policy "members read family redemptions" on public.reward_redemptions for select to authenticated
  using (family_id = public.current_family_id());
create policy "child requests approved family reward" on public.reward_redemptions for insert to authenticated
  with check (reward_redemptions.family_id = public.current_family_id() and reward_redemptions.status = 'pending' and exists (
    select 1 from public.children c where c.id = reward_redemptions.child_id and c.family_id = reward_redemptions.family_id and c.auth_user_id = auth.uid()) and exists (
    select 1 from public.rewards r where r.id = reward_redemptions.reward_id and r.family_id = reward_redemptions.family_id and r.status = 'approved' and r.active));
create policy "parent reviews family redemptions" on public.reward_redemptions for update to authenticated
  using (family_id = public.current_family_id() and public.is_family_parent())
  with check (family_id = public.current_family_id() and public.is_family_parent());

create or replace function public.deduct_approved_redemption()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  available_coins integer;
begin
  if old.status = 'pending' and new.status = 'approved' then
    -- Serialize approvals for the same child so two concurrent approvals cannot overspend.
    perform 1 from public.children where id = new.child_id for update;
    select coalesce(sum(coin_delta), 0)::integer into available_coins
      from public.transactions where child_id = new.child_id;
    if available_coins < new.cost_snapshot then
      raise exception 'Không đủ xu để duyệt yêu cầu đổi quà';
    end if;
    insert into public.transactions(family_id, child_id, source_redemption_id, xp_delta, coin_delta, reason, created_by)
      values (new.family_id, new.child_id, new.id, 0, -new.cost_snapshot,
        'Đổi quà: ' || coalesce((select title from public.rewards where id = new.reward_id), 'Phần thưởng'),
        coalesce(new.reviewed_by, auth.uid()))
      on conflict (source_redemption_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger deduct_coins_after_redemption_approval
  after update of status on public.reward_redemptions for each row execute procedure public.deduct_approved_redemption();

grant select, insert, update on public.rewards to authenticated;
grant select, insert, update on public.reward_redemptions to authenticated;

-- Populate starter rewards for existing families. Future families get the same catalog from the trigger below.
insert into public.rewards(family_id, title, description, cost_coins, status, suggested_by, reviewed_by)
select f.id, seed.title, seed.description, seed.cost, 'approved', f.parent_id, f.parent_id
from public.families f
cross join (values
  ('Món ăn yêu thích', 'Con chọn món cho bữa tối cuối tuần', 80),
  ('Một buổi đi chơi', 'Cả nhà cùng chọn địa điểm', 180),
  ('Sách mới', 'Chọn một cuốn con muốn đọc', 120)
) as seed(title, description, cost)
where not exists (select 1 from public.rewards r where r.family_id = f.id);

create or replace function public.seed_family_rewards()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.rewards(family_id, title, description, cost_coins, status, suggested_by, reviewed_by)
  values
    (new.id, 'Món ăn yêu thích', 'Con chọn món cho bữa tối cuối tuần', 80, 'approved', new.parent_id, new.parent_id),
    (new.id, 'Một buổi đi chơi', 'Cả nhà cùng chọn địa điểm', 180, 'approved', new.parent_id, new.parent_id),
    (new.id, 'Sách mới', 'Chọn một cuốn con muốn đọc', 120, 'approved', new.parent_id, new.parent_id);
  return new;
end;
$$;

create trigger seed_rewards_for_new_family
  after insert on public.families for each row execute procedure public.seed_family_rewards();

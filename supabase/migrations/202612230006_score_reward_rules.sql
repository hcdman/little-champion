-- Store the family's configurable coin rewards for school scores.
alter table public.families
  add column score_reward_9_coins integer not null default 30
    check (score_reward_9_coins between 0 and 100000),
  add column score_reward_10_coins integer not null default 50
    check (score_reward_10_coins between 0 and 100000);

-- Read the current family rules at approval time. Approval remains the only
-- event that writes the immutable reward ledger.
create or replace function public.award_approved_school_record()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  reward_xp integer;
  reward_coins integer;
begin
  if old.status = 'pending' and new.status = 'approved' then
    reward_xp := case when new.score >= 9 then 20 else 10 end;
    select case
      when new.score >= 10 then f.score_reward_10_coins
      when new.score >= 9 then f.score_reward_9_coins
      else 10
    end into reward_coins
      from public.families f where f.id = new.family_id;

    insert into public.transactions(family_id, child_id, source_school_record_id, xp_delta, coin_delta, reason, created_by)
      values (new.family_id, new.child_id, new.id, reward_xp, coalesce(reward_coins, 10),
        'Điểm kiểm tra được duyệt: ' || new.subject, coalesce(new.reviewed_by, auth.uid()))
      on conflict (source_school_record_id) do nothing;
  end if;
  return new;
end;
$$;

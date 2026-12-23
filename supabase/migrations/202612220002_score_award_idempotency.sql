-- Keep score approvals idempotent in the immutable reward ledger.
alter table public.transactions
  add column source_school_record_id uuid unique references public.school_records(id);

create or replace function public.award_approved_school_record()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  reward_xp integer;
  reward_coins integer;
begin
  if old.status = 'pending' and new.status = 'approved' then
    reward_xp := case when new.score >= 9 then 20 else 10 end;
    reward_coins := case when new.score >= 10 then 50 when new.score >= 9 then 30 else 10 end;
    insert into public.transactions(family_id, child_id, source_school_record_id, xp_delta, coin_delta, reason, created_by)
      values (new.family_id, new.child_id, new.id, reward_xp, reward_coins,
        'Điểm kiểm tra được duyệt: ' || new.subject, coalesce(new.reviewed_by, auth.uid()))
      on conflict (source_school_record_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger award_school_record_after_approval
  after update of status on public.school_records for each row execute procedure public.award_approved_school_record();

create policy "child updates own daily journal" on public.daily_logs for update to authenticated
  using (family_id = public.current_family_id() and exists (
    select 1 from public.children c where c.id = daily_logs.child_id and c.family_id = daily_logs.family_id and c.auth_user_id = auth.uid()))
  with check (family_id = public.current_family_id() and exists (
    select 1 from public.children c where c.id = daily_logs.child_id and c.family_id = daily_logs.family_id and c.auth_user_id = auth.uid()));
grant update on public.daily_logs to authenticated;

-- Scheduled jobs (plan §5.6). pg_cron is available on Supabase; skipped gracefully elsewhere.

create or replace function public.job_expire_favors() returns void
language sql security definer set search_path = public as $$
  update favors set status = 'expired' where status = 'open' and expires_at <= now()
$$;

create or replace function public.job_expire_reveals() returns void
language sql security definer set search_path = public as $$
  delete from contact_reveals where expires_at <= now()
$$;

create or replace function public.job_expire_invites() returns void
language sql security definer set search_path = public as $$
  delete from invites where used_at is null and expires_at <= now() - interval '30 days'
$$;

-- One 'reminder' notification per due reminder per day (push is sent by the notifications webhook).
create or replace function public.job_due_reminders() returns void
language sql security definer set search_path = public as $$
  insert into notifications (account_id, kind, ref_id)
  select r.owner, 'reminder', r.id
    from reminders r join accounts a on a.id = r.owner
   where r.next_due <= (now() at time zone 'Africa/Cairo')::date
     and coalesce((a.notify ->> 'reminders')::boolean, true)
     and not exists (
       select 1 from notifications n
        where n.kind = 'reminder' and n.ref_id = r.id
          and (n.created_at at time zone 'Africa/Cairo')::date = (now() at time zone 'Africa/Cairo')::date)
$$;

revoke execute on function public.job_expire_favors(), public.job_expire_reveals(),
  public.job_expire_invites(), public.job_due_reminders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('expire_favors', '*/10 * * * *', 'select public.job_expire_favors()');
    perform cron.schedule('expire_reveals', '*/10 * * * *', 'select public.job_expire_reveals()');
    perform cron.schedule('expire_invites', '0 3 * * *', 'select public.job_expire_invites()');
    -- 09:00 Africa/Cairo = 07:00 UTC (Egypt has no DST in winter; adjust to 06:00 UTC in summer if DST applies)
    perform cron.schedule('due_reminders', '0 7 * * *', 'select public.job_due_reminders()');
  else
    raise notice 'pg_cron not available: scheduled jobs not created';
  end if;
end $$;

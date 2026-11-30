-- Helper functions (plan §5.3). All STABLE SECURITY DEFINER with a fixed search_path.

-- Directed traversal steps over CONFIRMED relationships only.
create or replace view confirmed_edges with (security_invoker = true) as
  select r.person_b as from_p, r.person_a as to_p, 'parent'::text as step, true as family, r.id as rel_id
    from relationships r where r.status = 'confirmed' and r.type = 'parent'
  union all
  select r.person_a, r.person_b, 'child', true, r.id
    from relationships r where r.status = 'confirmed' and r.type = 'parent'
  union all
  select r.person_a, r.person_b, r.type::text, r.type in ('spouse', 'sibling'), r.id
    from relationships r where r.status = 'confirmed' and r.type <> 'parent'
  union all
  select r.person_b, r.person_a, r.type::text, r.type in ('spouse', 'sibling'), r.id
    from relationships r where r.status = 'confirmed' and r.type <> 'parent';

revoke all on confirmed_edges from anon, authenticated;

create or replace function public.me_person() returns uuid
language sql stable security definer set search_path = public as $$
  select person_id from accounts where id = auth.uid()
$$;

create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  )
$$;

create or replace function public.privacy_reach(p privacy_level) returns int
language sql immutable as $$
  select case p when 'only_me' then 0 when 'confirmed' then 1 else 2 end
$$;

-- Breadth-first shortest hop count over confirmed edges (cycle-safe, stops at max).
create or replace function public.degree_between(a_person uuid, b_person uuid, max_depth int) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  frontier uuid[] := array[a_person];
  seen uuid[] := array[a_person];
  d int := 0;
begin
  if a_person is null or b_person is null then return null; end if;
  if a_person = b_person then return 0; end if;
  while d < max_depth and cardinality(frontier) > 0 loop
    d := d + 1;
    select coalesce(array_agg(distinct e.to_p), '{}') into frontier
      from confirmed_edges e
     where e.from_p = any(frontier) and not (e.to_p = any(seen));
    if b_person = any(frontier) then return d; end if;
    seen := seen || frontier;
  end loop;
  return null;
end $$;

-- Mirrors lib/demo/logic.ts canSeePerson(). The stricter privacy of the two sides wins.
create or replace function public.can_see_person_as(viewer uuid, target uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := viewer;
  t people%rowtype;
  my_person uuid;
  my_priv privacy_level;
  t_priv privacy_level;
  reach int;
  d int;
begin
  if me is null then return false; end if;
  select * into t from people where id = target;
  if not found then return false; end if;
  if t.account_id = me then return true; end if;
  if t.account_id is not null and is_blocked(me, t.account_id) then return false; end if;
  if t.created_by = me then return true; end if;
  if t.account_id is null then return false; end if;  -- someone else's private placeholder

  select person_id, privacy into my_person, my_priv from accounts where id = me;
  if my_person is null then return false; end if;

  -- My inviter (who wrote my row into their tree) stays visible.
  if exists (select 1 from people where id = my_person and created_by = t.account_id) then return true; end if;

  -- A pending or confirmed link between this person and me, or someone I speak for
  -- (my own row or a placeholder I created): you can see who is asking / who you confirmed.
  if exists (
    select 1 from relationships r
      join people o on o.id = case when r.person_a = target then r.person_b else r.person_a end
     where r.status <> 'declined'
       and target in (r.person_a, r.person_b)
       and coalesce(o.account_id, o.created_by) = me
  ) then return true; end if;

  -- Answers to my favors (except "not me"), and requesters of favors shared with me.
  if exists (
    select 1 from favors f join favor_answers a on a.favor_id = f.id
     where f.requester = me and a.responder = t.account_id and a.answer <> 'not_me'
  ) or exists (
    select 1 from favors f join favor_recipients r on r.favor_id = f.id
     where f.requester = t.account_id and r.account_id = me
  ) then return true; end if;

  select privacy into t_priv from accounts where id = t.account_id;
  reach := least(privacy_reach(my_priv), privacy_reach(t_priv));
  if reach = 0 then return false; end if;
  d := degree_between(my_person, target, reach);
  return d is not null and d <= reach;
end $$;
revoke execute on function public.can_see_person_as(uuid, uuid) from public, anon, authenticated;

create or replace function public.can_see_person(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select can_see_person_as(auth.uid(), target)
$$;

-- The account that speaks for a person: its own account, or the placeholder's creator.
create or replace function public.owner_of(p uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(account_id, created_by) from people where id = p
$$;

-- Accounts allowed to answer a pending relationship (the non-proposing side).
create or replace function public.responders(rel_id uuid) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct o), '{}')
    from relationships r,
         lateral (values (owner_of(r.person_a)), (owner_of(r.person_b))) v(o)
   where r.id = rel_id and o is distinct from r.proposed_by
$$;

create or replace function public.notify(acc uuid, kind text, ref uuid) returns void
language sql security definer set search_path = public as $$
  insert into notifications (account_id, kind, ref_id) select acc, kind, ref where acc is not null
$$;

revoke execute on function public.notify(uuid, text, uuid) from public, anon, authenticated;

-- RPC functions (plan §5.5). All SECURITY DEFINER, validate auth.uid() first, fixed search_path.
-- Each one mirrors the same-named action in lib/demo/logic.ts (the demo build runs that copy).
-- Errors are raised with a stable code in the message (e.g. 'favor_limit') that the client translates.

create or replace function public.require_uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  return auth.uid();
end $$;

-- ---------------------------------------------------------------- onboarding

create or replace function public.complete_onboarding(
  p_display_name text, p_gender gender, p_birth_year int, p_city text,
  p_language text, p_privacy privacy_level, p_adult boolean
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  pid uuid;
begin
  if not coalesce(p_adult, false) then raise exception 'adult_required'; end if;
  if char_length(trim(p_display_name)) not between 1 and 80 then raise exception 'invalid_name'; end if;
  update accounts set language = p_language, privacy = p_privacy, is_adult_confirmed = true where id = me;
  select person_id into pid from accounts where id = me;
  if pid is not null then
    update people set display_name = trim(p_display_name), gender = p_gender, birth_year = p_birth_year, city = nullif(trim(p_city), '')
     where id = pid;
  else
    insert into people (account_id, display_name, gender, birth_year, city, created_by)
    values (me, trim(p_display_name), p_gender, p_birth_year, nullif(trim(p_city), ''), me)
    returning id into pid;
    update accounts set person_id = pid where id = me;
  end if;
  insert into circles (owner, name, kind)
  select me, k::text, k from unnest(array['family', 'friends', 'work']::circle_kind[]) k
   where not exists (select 1 from circles c where c.owner = me and c.kind = k);
  return pid;
end $$;

-- ---------------------------------------------------------------- relationships

-- Inserts a relationship; confirmed at once when the caller speaks for both sides (private tree facts).
create or replace function public.insert_rel(actor uuid, a uuid, b uuid, t rel_type) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  st rel_status;
  dup relationships%rowtype;
begin
  select * into dup from relationships
   where type = t and ((person_a = a and person_b = b) or (t <> 'parent' and person_a = b and person_b = a));
  if found then
    if dup.status = 'declined' then raise exception 'declined_before'; end if;
    return dup.id;
  end if;
  st := case when owner_of(a) = actor and owner_of(b) = actor then 'confirmed' else 'pending' end;
  insert into relationships (person_a, person_b, type, status, proposed_by, confirmed_at)
  values (a, b, t, st, actor, case when st = 'confirmed' then now() end)
  returning id into rid;
  if st = 'pending' then
    perform notify(x, 'confirm_request', rid) from unnest(responders(rid)) x;
  end if;
  return rid;
end $$;
revoke execute on function public.insert_rel(uuid, uuid, uuid, rel_type) from public, anon, authenticated;

create or replace function public.add_relative(
  p_anchor uuid, p_relation text, p_display_name text, p_gender gender default null,
  p_birth_year int default null, p_is_minor boolean default false
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  new_id uuid;
  g gender;
  t rel_type;
  kind circle_kind;
  x uuid;
  anchor_gender gender;
begin
  if me_person() is null then raise exception 'onboarding_required'; end if;
  if not can_see_person(p_anchor) then raise exception 'not_found'; end if;
  if char_length(trim(p_display_name)) not between 1 and 80 then raise exception 'invalid_name'; end if;
  case p_relation
    when 'father' then g := 'male'; t := 'parent';
    when 'mother' then g := 'female'; t := 'parent';
    when 'son' then g := 'male'; t := 'parent';
    when 'daughter' then g := 'female'; t := 'parent';
    when 'brother' then g := 'male'; t := 'sibling';
    when 'sister' then g := 'female'; t := 'sibling';
    when 'husband' then g := 'male'; t := 'spouse';
    when 'wife' then g := 'female'; t := 'spouse';
    when 'friend' then g := p_gender; t := 'friend';
    when 'colleague' then g := p_gender; t := 'colleague';
    else raise exception 'invalid_relation';
  end case;
  if g is null then raise exception 'gender_required'; end if;
  if p_is_minor and p_relation not in ('son', 'daughter') then raise exception 'minor_only_child'; end if;

  insert into people (display_name, gender, birth_year, is_minor, created_by)
  values (trim(p_display_name), g, p_birth_year, coalesce(p_is_minor, false), me)
  returning id into new_id;

  if p_relation in ('father', 'mother') then
    perform insert_rel(me, new_id, p_anchor, 'parent');
    -- the anchor's other parent becomes the spouse; the anchor's siblings get the new parent
    for x in select r.person_a from relationships r join people p on p.id = r.person_a
              where r.type = 'parent' and r.person_b = p_anchor and r.status = 'confirmed' and r.person_a <> new_id and p.gender <> g
    loop
      if can_see_person(x) then perform insert_rel(me, x, new_id, 'spouse'); end if;
    end loop;
    for x in select case when r.person_a = p_anchor then r.person_b else r.person_a end
               from relationships r where r.type = 'sibling' and r.status = 'confirmed' and p_anchor in (r.person_a, r.person_b)
    loop
      if can_see_person(x) then perform insert_rel(me, new_id, x, 'parent'); end if;
    end loop;
  elsif p_relation in ('son', 'daughter') then
    perform insert_rel(me, p_anchor, new_id, 'parent');
    if (select count(*) from relationships r where r.type = 'spouse' and r.status = 'confirmed' and p_anchor in (r.person_a, r.person_b)) = 1 then
      select case when r.person_a = p_anchor then r.person_b else r.person_a end into x
        from relationships r where r.type = 'spouse' and r.status = 'confirmed' and p_anchor in (r.person_a, r.person_b);
      if can_see_person(x) then perform insert_rel(me, x, new_id, 'parent'); end if;
    end if;
  else
    perform insert_rel(me, p_anchor, new_id, t);
    if t = 'sibling' then
      for x in select r.person_a from relationships r where r.type = 'parent' and r.person_b = p_anchor and r.status = 'confirmed'
      loop
        if can_see_person(x) then perform insert_rel(me, x, new_id, 'parent'); end if;
      end loop;
    end if;
  end if;

  kind := case when t in ('parent', 'sibling', 'spouse') then 'family' when t = 'friend' then 'friends' else 'work' end;
  insert into circle_members (circle_id, person_id)
  select c.id, new_id from circles c where c.owner = me and c.kind = kind limit 1
  on conflict do nothing;
  return new_id;
end $$;

create or replace function public.link_existing(p_person_a uuid, p_person_b uuid, p_type rel_type) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := require_uid();
begin
  if p_person_a = p_person_b then raise exception 'invalid_relation'; end if;
  if not (can_see_person(p_person_a) and can_see_person(p_person_b)) then raise exception 'not_found'; end if;
  if me not in (owner_of(p_person_a), owner_of(p_person_b)) then raise exception 'forbidden'; end if;
  if is_blocked(owner_of(p_person_a), owner_of(p_person_b)) then raise exception 'blocked'; end if;
  return insert_rel(me, p_person_a, p_person_b, p_type);
end $$;

create or replace function public.respond_relationship(p_id uuid, p_action text, p_new_type rel_type default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  r relationships%rowtype;
begin
  select * into r from relationships where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if r.status <> 'pending' then raise exception 'not_pending'; end if;
  if not (me = any(responders(p_id))) then raise exception 'forbidden'; end if;
  if p_action = 'confirm' then
    update relationships set status = 'confirmed', confirmed_at = now() where id = p_id;
    perform notify(r.proposed_by, 'relationship_confirmed', p_id);
  elsif p_action = 'decline' then
    update relationships set status = 'declined' where id = p_id;
  elsif p_action = 'correct' then
    if p_new_type is null then raise exception 'invalid_relation'; end if;
    -- the original proposer now has to agree with the correction
    update relationships set type = p_new_type, proposed_by = me where id = p_id;
    perform notify(r.proposed_by, 'confirm_request', p_id);
  else
    raise exception 'invalid_action';
  end if;
  update notifications set read_at = now()
   where account_id = me and ref_id = p_id and kind = 'confirm_request' and read_at is null;
end $$;

create or replace function public.hide_relationship(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := require_uid();
begin
  update relationships set hidden_by = array(select distinct unnest(hidden_by || me))
   where id = p_id and (status = 'confirmed' or me in (owner_of(person_a), owner_of(person_b), proposed_by));
  if not found then raise exception 'not_found'; end if;
end $$;

-- ---------------------------------------------------------------- invites

create or replace function public.random_code(len int default 10) returns text
language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
    from generate_series(1, len)
$$;

create or replace function public.create_invite(p_person uuid, p_phone text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  p people%rowtype;
  inv invites%rowtype;
  lang text;
begin
  select * into p from people where id = p_person;
  if not found or p.account_id is not null or p.created_by <> me then raise exception 'forbidden'; end if;
  if p.is_minor then raise exception 'minor_no_invite'; end if;
  if (select count(*) from invites where created_by = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'invite_limit';
  end if;
  select * into inv from invites where person_id = p_person and used_at is null and expires_at > now() limit 1;
  if not found then
    insert into invites (code, person_id, created_by, sent_to_phone)
    values (random_code(10), p_person, me, p_phone) returning * into inv;
  end if;
  select language into lang from accounts where id = me;
  return jsonb_build_object('code', inv.code, 'path', '/' || lang || '/invite/?code=' || inv.code, 'expires_at', inv.expires_at);
end $$;

-- Public preview for the invite landing page (works before sign-in; reveals only names + relation).
create or replace function public.invite_preview(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  inv invites%rowtype;
begin
  select * into inv from invites where code = upper(trim(p_code));
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if inv.used_at is not null then return jsonb_build_object('status', 'used'); end if;
  if inv.expires_at <= now() then return jsonb_build_object('status', 'expired'); end if;
  return jsonb_build_object(
    'status', 'ok',
    'inviter', (select display_name from people where account_id = inv.created_by),
    'name', (select display_name from people where id = inv.person_id)
  );
end $$;
grant execute on function public.invite_preview(text) to anon;

create or replace function public.claim_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  inv invites%rowtype;
  ph people%rowtype;
  mine uuid;
  r relationships%rowtype;
  na uuid;
  nb uuid;
  dup relationships%rowtype;
begin
  select * into inv from invites where code = upper(trim(p_code)) for update;
  if not found then raise exception 'invite_not_found'; end if;
  if inv.used_at is not null then raise exception 'invite_used'; end if;
  if inv.expires_at <= now() then raise exception 'invite_expired'; end if;
  if inv.created_by = me then raise exception 'invite_own'; end if;
  select * into ph from people where id = inv.person_id for update;
  if ph.account_id is not null then raise exception 'invite_used'; end if;

  mine := me_person();
  if mine is null then
    update people set account_id = me where id = ph.id;
    update accounts set person_id = ph.id where id = me;
    mine := ph.id;
  else
    -- Merge the placeholder into the claimer's person. Duplicates keep the earliest fact.
    for r in select * from relationships where ph.id in (person_a, person_b) order by created_at loop
      na := case when r.person_a = ph.id then mine else r.person_a end;
      nb := case when r.person_b = ph.id then mine else r.person_b end;
      if na = nb then
        delete from relationships where id = r.id;
        continue;
      end if;
      select * into dup from relationships x
       where x.id <> r.id and x.type = r.type
         and ((x.person_a = na and x.person_b = nb) or (r.type <> 'parent' and x.person_a = nb and x.person_b = na));
      if found then
        if dup.created_at <= r.created_at then
          delete from relationships where id = r.id;
        else
          delete from relationships where id = dup.id;
          update relationships set person_a = na, person_b = nb where id = r.id;
        end if;
      else
        update relationships set person_a = na, person_b = nb where id = r.id;
      end if;
    end loop;
    insert into circle_members (circle_id, person_id)
      select circle_id, mine from circle_members where person_id = ph.id on conflict do nothing;
    update reminders set person_id = mine where person_id = ph.id
      and not exists (select 1 from reminders x where x.owner = reminders.owner and x.person_id = mine);
    update invites set person_id = mine where id = inv.id;
    delete from people where id = ph.id;
  end if;

  -- Facts the inviter wrote about the claimer now need the claimer's confirmation.
  for r in select * from relationships
            where mine in (person_a, person_b) and status = 'confirmed' and proposed_by = inv.created_by loop
    update relationships set status = 'pending', confirmed_at = null where id = r.id;
    perform notify(me, 'confirm_request', r.id);
  end loop;

  update invites set used_at = now(), used_by = me where id = inv.id;
  perform notify(inv.created_by, 'invite_claimed', mine);
  return mine;
end $$;

-- ---------------------------------------------------------------- kinship paths

-- Shortest confirmed path from the caller: family-only first (≤ 6 steps), then allowing
-- up to 2 non-family steps. Names of people the caller can't see come back as null.
create or replace function public.relation_path(p_target uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := require_uid();
  src uuid := me_person();
  pass int;
  frontier uuid[];
  nxt uuid[];
  visited jsonb;
  d int;
  e record;
  cur uuid;
  steps jsonb := '[]';
  fam int;
  soc int;
  node jsonb;
  p people%rowtype;
begin
  if src is null or p_target is null then return null; end if;
  if src = p_target then return '[]'::jsonb; end if;
  for pass in 1..2 loop
    frontier := array[src];
    visited := jsonb_build_object(src::text, jsonb_build_object('prev', null));
    d := 0;
    while d < (case when pass = 1 then 6 else 8 end) and cardinality(frontier) > 0 and not visited ? p_target::text loop
      d := d + 1;
      nxt := '{}';
      for e in
        select distinct on (ce.to_p) ce.from_p, ce.to_p, ce.step
          from confirmed_edges ce
          join people tp on tp.id = ce.to_p
         where ce.from_p = any(frontier)
           and (pass = 2 or ce.family)
           and not visited ? ce.to_p::text
           and (tp.account_id is null or not is_blocked(me, tp.account_id))
         order by ce.to_p, ce.family desc, ce.from_p
      loop
        visited := visited || jsonb_build_object(e.to_p::text, jsonb_build_object('prev', e.from_p, 'step', e.step));
        nxt := nxt || e.to_p;
      end loop;
      frontier := nxt;
    end loop;
    if visited ? p_target::text then
      steps := '[]';
      fam := 0;
      soc := 0;
      cur := p_target;
      while cur <> src loop
        node := visited -> cur::text;
        select * into p from people where id = cur;
        steps := jsonb_build_object(
          'person_id', cur,
          'display_name', case when can_see_person(cur) then p.display_name end,
          'gender', p.gender,
          'step', node ->> 'step'
        ) || '[]'::jsonb || steps;
        if node ->> 'step' in ('parent', 'child', 'sibling', 'spouse') then fam := fam + 1; else soc := soc + 1; end if;
        cur := (node ->> 'prev')::uuid;
      end loop;
      if fam <= 6 and soc <= 2 then return steps; end if;
    end if;
  end loop;
  return null;
end $$;

create or replace function public.rotate_qr() returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := require_uid(); tok text;
begin
  update accounts set qr_token = encode(extensions.gen_random_bytes(12), 'hex'), qr_rotated_at = now()
   where id = me and qr_rotated_at < now() - interval '24 hours';
  select qr_token into tok from accounts where id = me;
  return tok;
end $$;

create or replace function public.scan_relate(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := require_uid();
  t accounts%rowtype;
begin
  select * into t from accounts where qr_token = trim(p_token);
  if not found or t.person_id is null or is_blocked(me, t.id) then raise exception 'qr_invalid'; end if;
  if t.qr_rotated_at < now() - interval '48 hours' then raise exception 'qr_expired'; end if;
  return jsonb_build_object('person_id', t.person_id, 'path', relation_path(t.person_id));
end $$;

-- ---------------------------------------------------------------- favors

-- Fan-out: degree 1 = account holders in the chosen circles; degree 2 = their confirmed
-- direct connections who allow friends-of-friends. Blocked and only_me accounts excluded.
create or replace function public.favor_audience(p_circle_ids uuid[], p_max_degree int)
returns table (account_id uuid, degree int)
language sql stable security definer set search_path = public as $$
  with first as (
    select distinct a.id as account_id, p.id as person_id
      from circles c
      join circle_members m on m.circle_id = c.id
      join people p on p.id = m.person_id
      join accounts a on a.id = p.account_id
     where c.owner = auth.uid() and c.id = any(p_circle_ids)
       and a.id <> auth.uid() and a.privacy <> 'only_me' and not is_blocked(auth.uid(), a.id)
  ),
  second as (
    select distinct a.id as account_id
      from first f
      join confirmed_edges e on e.from_p = f.person_id
      join people q on q.id = e.to_p
      join accounts a on a.id = q.account_id
     where p_max_degree = 2 and a.id <> auth.uid() and a.privacy = 'friends_of_friends'
       and not is_blocked(auth.uid(), a.id)
       and a.id not in (select account_id from first)
  )
  select account_id, 1 from first
  union
  select account_id, 2 from second
$$;

create or replace function public.create_favor(
  p_category favor_category, p_body text, p_city text, p_max_degree int,
  p_circle_ids uuid[], p_expires_in text, p_request_id text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  fid uuid;
  ttl interval;
  n int;
begin
  if me_person() is null then raise exception 'onboarding_required'; end if;
  select id into fid from favors where requester = me and request_id = p_request_id;
  if found then return fid; end if;  -- idempotent
  if char_length(trim(p_body)) not between 5 and 280 then raise exception 'favor_body'; end if;
  ttl := case p_expires_in when '6h' then interval '6 hours' when '24h' then interval '24 hours' when '3d' then interval '3 days' end;
  if ttl is null then raise exception 'favor_expiry'; end if;
  if p_max_degree not in (1, 2) then raise exception 'favor_degree'; end if;
  if (select count(*) from favors where requester = me and status = 'open') >= 3 then raise exception 'favor_limit'; end if;
  select count(*) into n from favor_audience(p_circle_ids, p_max_degree);
  if n = 0 then raise exception 'favor_no_audience'; end if;

  insert into favors (request_id, requester, category, body, city, max_degree, expires_at)
  values (p_request_id, me, p_category, trim(p_body), nullif(trim(p_city), ''), p_max_degree, now() + ttl)
  returning id into fid;
  insert into favor_circles (favor_id, circle_id)
    select fid, c.id from circles c where c.owner = me and c.id = any(p_circle_ids);
  insert into favor_recipients (favor_id, account_id, degree)
    select fid, a.account_id, a.degree from favor_audience(p_circle_ids, p_max_degree) a;
  perform notify(r.account_id, 'favor', fid) from favor_recipients r where r.favor_id = fid;
  return fid;
end $$;

create or replace function public.answer_favor(p_favor uuid, p_answer favor_answer) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  f favors%rowtype;
begin
  select * into f from favors where id = p_favor;
  if not found or not exists (select 1 from favor_recipients where favor_id = p_favor and account_id = me)
     or is_blocked(me, f.requester) then
    raise exception 'not_found';
  end if;
  if f.status <> 'open' or f.expires_at <= now() then raise exception 'favor_closed'; end if;
  insert into favor_answers (favor_id, responder, answer) values (p_favor, me, p_answer)
  on conflict (favor_id, responder) do update set answer = excluded.answer, created_at = now();
  if p_answer <> 'not_me' then perform notify(f.requester, 'favor_answer', p_favor); end if;
  update notifications set read_at = now() where account_id = me and ref_id = p_favor and kind = 'favor';
end $$;

create or replace function public.choose_helper(p_favor uuid, p_responder uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := require_uid();
begin
  if not exists (select 1 from favors where id = p_favor and requester = me) then raise exception 'forbidden'; end if;
  if not exists (select 1 from favors where id = p_favor and status = 'open') then raise exception 'favor_closed'; end if;
  if not exists (select 1 from favor_answers where favor_id = p_favor and responder = p_responder and answer <> 'not_me') then
    raise exception 'not_found';
  end if;
  update favors set helper = p_responder where id = p_favor;
  perform notify(p_responder, 'helper_chosen', p_favor);
end $$;

create or replace function public.reveal_contact(p_favor uuid, p_channel contact_channel) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  f favors%rowtype;
  c private_contacts%rowtype;
  rid uuid;
begin
  select * into f from favors where id = p_favor for update;
  if not found or f.helper is distinct from me then raise exception 'forbidden'; end if;
  if f.status <> 'open' then raise exception 'favor_closed'; end if;
  select * into c from private_contacts where account_id = me;
  if (p_channel = 'call' and c.phone is null)
     or (p_channel = 'whatsapp' and coalesce(c.whatsapp, c.phone) is null)
     or (p_channel = 'email' and c.email is null) then
    raise exception 'no_contact_for_channel';
  end if;
  insert into contact_reveals (favor_id, from_account, to_account, channel)
  values (p_favor, me, f.requester, p_channel) returning id into rid;
  update favors set status = 'helped' where id = p_favor;
  perform notify(f.requester, 'reveal', rid);
  return rid;
end $$;

-- Returns ONLY the revealed channel's value, only to the receiver, only while active.
create or replace function public.get_revealed_contact(p_reveal uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := require_uid();
  r contact_reveals%rowtype;
  c private_contacts%rowtype;
begin
  select * into r from contact_reveals where id = p_reveal and to_account = me and expires_at > now();
  if not found then return null; end if;
  select * into c from private_contacts where account_id = r.from_account;
  return jsonb_build_object(
    'channel', r.channel,
    'value', case r.channel when 'call' then c.phone when 'whatsapp' then coalesce(c.whatsapp, c.phone) else c.email end,
    'expires_at', r.expires_at
  );
end $$;

create or replace function public.forward_favor(p_favor uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := require_uid();
  f favors%rowtype;
begin
  select * into f from favors where id = p_favor;
  if not found or not exists (select 1 from favor_recipients where favor_id = p_favor and account_id = me) then
    raise exception 'not_found';
  end if;
  -- Does not add anyone to the recipients: it only returns text to share outside Sila.
  return jsonb_build_object('body', f.body, 'path', '/favor/?id=' || f.id);
end $$;

-- ---------------------------------------------------------------- reminders, moments

create or replace function public.set_reminder(p_person uuid, p_every_days int) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := require_uid();
begin
  if not can_see_person(p_person) then raise exception 'not_found'; end if;
  delete from reminders where owner = me and person_id = p_person;
  if p_every_days is not null then
    insert into reminders (owner, person_id, every_days, next_due)
    values (me, p_person, p_every_days, current_date + p_every_days);
  end if;
end $$;

create or replace function public.log_contact(p_person uuid) returns void
language sql security definer set search_path = public as $$
  update reminders set last_contacted = current_date, next_due = current_date + every_days
   where owner = auth.uid() and person_id = p_person
$$;

create or replace function public.post_moment(p_kind text, p_person uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_uid();
  mid uuid;
  a accounts%rowtype;
begin
  if not can_see_person(p_person) then raise exception 'not_found'; end if;
  insert into family_moments (kind, person_id, created_by) values (p_kind, p_person, me) returning id into mid;
  if p_kind = 'passing' then
    update people set is_deceased = true where id = p_person and (created_by = me and account_id is null);
  end if;
  -- Notify confirmed relatives of that branch (≤ 2 steps) who can see the person.
  for a in select * from accounts where id <> me and person_id is not null and (notify ->> 'moments')::boolean loop
    if degree_between(a.person_id, p_person, 2) is not null and can_see_person_as(a.id, p_person) then
      perform notify(a.id, 'moment', mid);
    end if;
  end loop;
  return mid;
end $$;

-- ---------------------------------------------------------------- data rights

create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := require_uid();
  mp uuid := me_person();
begin
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select to_jsonb(a) - 'qr_token' from accounts a where a.id = me),
    'contacts', (select to_jsonb(c) from private_contacts c where c.account_id = me),
    'person', (select to_jsonb(p) from people p where p.id = mp),
    'people_i_created', coalesce((select jsonb_agg(to_jsonb(p)) from people p where p.created_by = me and p.id is distinct from mp), '[]'),
    'relationships', coalesce((
      select jsonb_agg(to_jsonb(r) || jsonb_build_object(
        'other_name', (select case when can_see_person(o.id) then o.display_name end
                         from people o where o.id = case when r.person_a = mp then r.person_b else r.person_a end)))
        from relationships r where mp in (r.person_a, r.person_b)), '[]'),
    'circles', coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object('members',
        (select coalesce(jsonb_agg(m.person_id), '[]') from circle_members m where m.circle_id = c.id)))
        from circles c where c.owner = me), '[]'),
    'favors', coalesce((select jsonb_agg(to_jsonb(f)) from favors f where f.requester = me), '[]'),
    'favor_answers', coalesce((select jsonb_agg(to_jsonb(x)) from favor_answers x where x.responder = me), '[]'),
    'reminders', coalesce((select jsonb_agg(to_jsonb(x)) from reminders x where x.owner = me), '[]'),
    'blocks', coalesce((select jsonb_agg(to_jsonb(x)) from blocks x where x.blocker = me), '[]')
  );
end $$;

-- Deletes the account, its person, all its links and every placeholder it created.
-- Requires a sign-in within the last 15 minutes (re-authentication).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := require_uid();
  auth_time bigint;
begin
  select max((x ->> 'timestamp')::bigint) into auth_time from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) x;
  if auth_time is null or auth_time < extract(epoch from now()) - 900 then
    raise exception 'reauth_required';
  end if;
  -- People I created who have since claimed their row keep it.
  update people set created_by = account_id where created_by = me and account_id is not null and account_id <> me;
  delete from people where id = me_person();
  delete from people where created_by = me;            -- placeholders (+ their relationships by cascade)
  delete from auth.users where id = me;                 -- cascades to accounts and every owned row
end $$;

-- Lock down: RPCs are for signed-in users only (invite_preview is the anon exception).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       'complete_onboarding', 'add_relative', 'link_existing', 'respond_relationship', 'hide_relationship',
       'create_invite', 'claim_invite', 'relation_path', 'rotate_qr', 'scan_relate', 'favor_audience',
       'create_favor', 'answer_favor', 'choose_helper', 'reveal_contact', 'get_revealed_contact',
       'forward_favor', 'set_reminder', 'log_contact', 'post_moment', 'export_my_data', 'delete_my_account')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

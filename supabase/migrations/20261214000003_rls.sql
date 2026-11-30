-- Row Level Security policies (plan §5.4). Default deny; everything below is an explicit allow.

-- accounts: own row only. Inserted by the signup trigger; deleted via delete_my_account().
create policy accounts_select on accounts for select to authenticated using (id = auth.uid());
create policy accounts_update on accounts for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Columns that must only change through RPCs:
revoke update on accounts from authenticated, anon;
grant update (language, privacy, notify) on accounts to authenticated;

-- people
create policy people_select on people for select to authenticated using (can_see_person(id));
create policy people_insert on people for insert to authenticated
  with check (created_by = auth.uid() and account_id is null);
create policy people_update on people for update to authenticated
  using ((account_id is null and created_by = auth.uid()) or account_id = auth.uid())
  with check ((account_id is null and created_by = auth.uid()) or account_id = auth.uid());
create policy people_delete on people for delete to authenticated
  using (account_id is null and created_by = auth.uid());
revoke update on people from authenticated, anon;
grant update (display_name, gender, birth_year, is_deceased, city, photo_path) on people to authenticated;

-- private_contacts: owner only. Others get a single channel through get_revealed_contact().
create policy contacts_all on private_contacts for all to authenticated
  using (account_id = auth.uid()) with check (account_id = auth.uid());

-- relationships
create policy rel_select on relationships for select to authenticated using (
  case
    when status = 'pending' then auth.uid() in (owner_of(person_a), owner_of(person_b), proposed_by)
    when status = 'declined' then auth.uid() in (owner_of(person_a), owner_of(person_b), proposed_by)
    else can_see_person(person_a) and can_see_person(person_b)
  end
);
-- Direct inserts can only propose (pending). Private facts are confirmed by add_relative().
create policy rel_insert on relationships for insert to authenticated with check (
  status = 'pending' and proposed_by = auth.uid()
  and auth.uid() in (owner_of(person_a), owner_of(person_b))
  and can_see_person(person_a) and can_see_person(person_b)
);
create policy rel_delete on relationships for delete to authenticated using (
  auth.uid() in (owner_of(person_a), owner_of(person_b), proposed_by)
);
-- No update policy: respond_relationship() / hide_relationship() only.
revoke update on relationships from authenticated, anon;

-- circles / circle_members: owner
create policy circles_all on circles for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy circle_members_all on circle_members for all to authenticated
  using (exists (select 1 from circles c where c.id = circle_id and c.owner = auth.uid()))
  with check (exists (select 1 from circles c where c.id = circle_id and c.owner = auth.uid()) and can_see_person(person_id));

-- invites: creator (create via create_invite() for the rate limit; claim via claim_invite())
create policy invites_select on invites for select to authenticated using (created_by = auth.uid());
create policy invites_delete on invites for delete to authenticated using (created_by = auth.uid());

-- favors (helpers are SECURITY DEFINER so policies don't recurse into each other)
create or replace function public.is_favor_requester(fid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from favors where id = fid and requester = auth.uid())
$$;
create or replace function public.is_favor_recipient(fid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from favor_recipients where favor_id = fid and account_id = auth.uid())
$$;
create or replace function public.favor_is_open(fid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from favors where id = fid and status = 'open' and expires_at > now())
$$;

create policy favors_select on favors for select to authenticated using (
  requester = auth.uid()
  or (is_favor_recipient(favors.id) and not is_blocked(auth.uid(), requester))
);
create policy favors_update on favors for update to authenticated
  using (requester = auth.uid()) with check (requester = auth.uid() and status in ('open', 'cancelled'));
revoke update on favors from authenticated, anon;
grant update (status) on favors to authenticated;

create policy favor_circles_select on favor_circles for select to authenticated
  using (is_favor_requester(favor_id));

create policy favor_recipients_select on favor_recipients for select to authenticated using (
  account_id = auth.uid() or is_favor_requester(favor_id)
);

-- favor_answers: own answer; requester sees all EXCEPT "not me"
create policy answers_select on favor_answers for select to authenticated using (
  responder = auth.uid()
  or (answer <> 'not_me' and is_favor_requester(favor_id))
);
create policy answers_insert on favor_answers for insert to authenticated with check (
  responder = auth.uid()
  and is_favor_recipient(favor_id) and favor_is_open(favor_id)
);
create policy answers_update on favor_answers for update to authenticated
  using (responder = auth.uid()) with check (responder = auth.uid());
create policy answers_delete on favor_answers for delete to authenticated using (responder = auth.uid());

-- contact_reveals: either party sees the row (not the value); the giver can revoke.
create policy reveals_select on contact_reveals for select to authenticated
  using (from_account = auth.uid() or to_account = auth.uid());
create policy reveals_delete on contact_reveals for delete to authenticated using (from_account = auth.uid());

-- owner-only tables
create policy reminders_all on reminders for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid() and can_see_person(person_id));
create policy push_tokens_all on push_tokens for all to authenticated
  using (account_id = auth.uid()) with check (account_id = auth.uid());
create policy notifications_select on notifications for select to authenticated using (account_id = auth.uid());
create policy notifications_update on notifications for update to authenticated
  using (account_id = auth.uid()) with check (account_id = auth.uid());
create policy notifications_delete on notifications for delete to authenticated using (account_id = auth.uid());

-- family moments
create policy moments_select on family_moments for select to authenticated using (can_see_person(person_id));
create policy moments_insert on family_moments for insert to authenticated
  with check (created_by = auth.uid() and can_see_person(person_id));
create policy moments_delete on family_moments for delete to authenticated using (created_by = auth.uid());

-- blocks
create policy blocks_select on blocks for select to authenticated using (blocker = auth.uid());
create policy blocks_insert on blocks for insert to authenticated with check (blocker = auth.uid());
create policy blocks_delete on blocks for delete to authenticated using (blocker = auth.uid());

-- reports: anyone signed in can file; reporters see their own
create policy reports_select on reports for select to authenticated using (reporter = auth.uid());
create policy reports_insert on reports for insert to authenticated with check (reporter = auth.uid());

-- Weekly moderation view for the named reviewer (service role / dashboard only).
create or replace view open_reports with (security_invoker = true) as
  select r.*, f.body as favor_body from reports r left join favors f on f.id = r.target_favor where r.status = 'open';
revoke all on open_reports from anon, authenticated;

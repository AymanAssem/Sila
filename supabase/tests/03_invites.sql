begin;
\ir helpers/setup.psql
select * from no_plan();

-- anon preview of an invite
select pg_temp.login(null);
select is((invite_preview('LA2LAAS3MT') ->> 'status'), 'ok', 'anon can preview a valid invite');
select is((invite_preview('NOPE000000') ->> 'status'), 'not_found', 'unknown invite');
select throws_ok($$ select claim_invite('LA2LAAS3MT') $$, '42501', null, 'anon cannot claim');
select pg_temp.logout();

-- create_invite rules
select pg_temp.login('ayman');
select is((create_invite(pg_temp.per('laila')) ->> 'code'), 'LA2LAAS3MT', 'existing open invite is reused');
select throws_ok($$ select create_invite(pg_temp.per('yassin')) $$, 'P0001', 'minor_no_invite', 'children cannot be invited');
select throws_ok($$ select create_invite(pg_temp.per('sara')) $$, 'P0001', 'forbidden', 'cannot invite a claimed person');
select throws_ok($$ select claim_invite('LA2LAAS3MT') $$, 'P0001', 'invite_own', 'cannot claim own invite');
select pg_temp.logout();
select pg_temp.login('sara');
select is((select count(*)::int from invites), 0, 'invites are private to their creator');
select pg_temp.logout();

-- A brand-new user claims Laila
insert into auth.users (id, phone) values ('00000000-0000-4000-a000-0000000000aa', '201099999999');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000aa"}', true);
set local role authenticated;
select is(claim_invite('la2laas3mt'), pg_temp.per('laila'), 'claim returns the placeholder person');
select ok((select count(*) from relationships where pg_temp.per('laila') in (person_a, person_b) and status = 'pending') > 0, 'facts written by the inviter now wait for the claimer');
select ok((select count(*) from notifications where kind = 'confirm_request') > 0, 'claimer gets confirm requests');
select lives_ok($$ select respond_relationship(id, 'confirm') from relationships where pg_temp.per('laila') in (person_a, person_b) and status = 'pending' $$, 'claimer confirms');
select is(relation_path(pg_temp.per('ayman')) -> -1 ->> 'display_name', 'Ayman Assem', 'claimer sees the inviter by name');
select throws_ok($$ select claim_invite('LA2LAAS3MT') $$, 'P0001', 'invite_used', 'invite cannot be reused');
reset role;
select is((select account_id from people where id = pg_temp.per('laila')), '00000000-0000-4000-a000-0000000000aa'::uuid, 'placeholder now belongs to the claimer');
select ok(exists(select 1 from notifications where account_id = pg_temp.acc('ayman') and kind = 'invite_claimed'), 'inviter notified');

-- Merge: an existing user claims a placeholder; duplicates keep the earliest
select pg_temp.login('ayman');
select lives_ok($$ select create_invite(pg_temp.per('hoda')) $$, 'invite Hoda');
select pg_temp.logout();
select code as hoda_code from invites where person_id = pg_temp.per('hoda') \gset
select pg_temp.login('dina');
select lives_ok(format('select claim_invite(%L)', :'hoda_code'), 'existing user claims (merge)');
select pg_temp.logout();
select ok(not exists(select 1 from people where id = pg_temp.per('hoda')), 'placeholder row merged away');
select ok(exists(select 1 from relationships where person_a = pg_temp.per('dina') and person_b = pg_temp.per('mariam') and type = 'parent'), 'links moved onto the claimer''s person');
select ok(not exists(select 1 from relationships where pg_temp.per('hoda') in (person_a, person_b)), 'no links left on the placeholder');

-- 20 invites per day
select pg_temp.login('ayman');
select lives_ok($$ select create_invite(add_relative(pg_temp.per('ayman'), 'friend', 'F' || g, 'male')) from generate_series(1, 18) g $$, 'up to 20 invites today');
select throws_ok($$ select create_invite(add_relative(pg_temp.per('ayman'), 'friend', 'Last', 'male')) $$, 'P0001', 'invite_limit', '21st invite in a day is rejected');
select pg_temp.logout();

select * from finish();
rollback;

begin;
\ir helpers/setup.psql
select * from no_plan();

-- RLS is on for every public table
select is((select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0, 'RLS enabled on every table');

-- anon sees nothing
select pg_temp.login(null);
select is((select count(*)::int from people), 0, 'anon cannot read people');
select is((select count(*)::int from relationships), 0, 'anon cannot read relationships');
select pg_temp.logout();

-- Ayman sees his own placeholders
select pg_temp.login('ayman');
select ok(exists(select 1 from people where id = pg_temp.per('hassan')), 'creator sees own placeholder');
select ok(exists(select 1 from people where id = pg_temp.per('ayman')), 'sees self');
select ok(exists(select 1 from people where id = pg_temp.per('omark')), 'sees the person proposing a pending link');
select pg_temp.logout();

-- Sara cannot see Ayman's private placeholders (negative)
select pg_temp.login('sara');
select ok(not exists(select 1 from people where id = pg_temp.per('hassan')), 'user B cannot read A''s placeholders');
select ok(not exists(select 1 from people where id = pg_temp.per('yassin')), 'children placeholders are private');
select ok(not exists(select 1 from people where id = pg_temp.per('karim')), 'pending proposer invisible to third parties');
select ok(not exists(select 1 from people where id = pg_temp.per('omark')), 'pending link person invisible to third parties');
select ok(exists(select 1 from people where id = pg_temp.per('ayman')), 'confirmed sibling visible');
select ok(not exists(select 1 from relationships where proposed_by = pg_temp.acc('omark')), 'pending relationship hidden from third party');
select pg_temp.logout();

-- privacy only_me: nobody else sees Lina (except via explicit links)
update accounts set privacy = 'only_me' where id = pg_temp.acc('lina');
select pg_temp.login('dina');
select ok(not exists(select 1 from people where id = pg_temp.per('lina')), 'only_me hides an account from 2nd degree');
select pg_temp.logout();

-- blocked users see nothing of each other
insert into blocks (blocker, blocked) values (pg_temp.acc('ayman'), pg_temp.acc('lina'));
select pg_temp.login('lina');
select ok(not exists(select 1 from people where id = pg_temp.per('ayman')), 'blocked: blockee cannot see blocker');
select pg_temp.logout();
select pg_temp.login('ayman');
select ok(not exists(select 1 from people where id = pg_temp.per('lina')), 'blocked: blocker cannot see blockee');
select pg_temp.logout();

-- contacts hidden without a reveal
select pg_temp.login('sara');
select is((select count(*)::int from private_contacts), 1, 'only own private contacts readable');
select ok(not exists(select 1 from private_contacts where account_id = pg_temp.acc('ayman')), 'cannot read another user''s phone');
select pg_temp.logout();

-- people insert / update guards
select pg_temp.login('sara');
select lives_ok($$ insert into people (display_name, gender, created_by) values ('New aunt', 'female', pg_temp.acc('sara')) $$, 'can insert own placeholder');
select throws_ok($$ insert into people (display_name, gender, created_by) values ('Fake', 'male', pg_temp.acc('ayman')) $$, '42501', null, 'cannot insert a placeholder as someone else');
select throws_ok($$ insert into people (display_name, gender, created_by, account_id) values ('Fake', 'male', pg_temp.acc('sara'), pg_temp.acc('lina')) $$, '42501', null, 'cannot attach a placeholder to another account');
update people set display_name = 'Hacked' where id = pg_temp.per('hassan');
select pg_temp.logout();
select is((select display_name from people where id = pg_temp.per('hassan')), 'Hassan Assem', 'cannot rename someone else''s placeholder');

-- accounts: own row only
select pg_temp.login('sara');
select is((select count(*)::int from accounts), 1, 'sees only own account');
select throws_ok($$ update accounts set is_adult_confirmed = false where id = pg_temp.acc('sara') $$, '42501', null, 'protected account columns only change via RPC');
select pg_temp.logout();

select * from finish();
rollback;

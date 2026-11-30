begin;
\ir helpers/setup.psql
select * from no_plan();

-- requester never sees "not me"
select pg_temp.login('ayman');
select is((select count(*)::int from favor_answers where favor_id = pg_temp.sid('f_pediatrician')), 2, 'requester sees can_help + know_someone only');
select ok(not exists(select 1 from favor_answers where answer = 'not_me'), '"not me" answers are hidden from the requester');
select ok(exists(select 1 from favors where id = pg_temp.sid('f_alex')), 'recipient sees a favor shared with them');
select pg_temp.logout();
select pg_temp.login('ahmed');
select is((select answer::text from favor_answers where favor_id = pg_temp.sid('f_pediatrician')), 'not_me', 'responder sees own answer');
select is((select count(*)::int from favor_answers where favor_id = pg_temp.sid('f_pediatrician')), 1, 'responders do not see each other''s answers');
select pg_temp.logout();
select pg_temp.login('dina');
select ok(not exists(select 1 from favors where id = pg_temp.sid('f_pediatrician')), 'non-recipients cannot see a favor');
select throws_ok($$ select answer_favor(pg_temp.sid('f_pediatrician'), 'can_help') $$, 'P0001', 'not_found', 'non-recipients cannot answer');
select pg_temp.logout();

-- create_favor validation, limits, idempotency, audience
select pg_temp.login('ayman');
select throws_ok($$ select create_favor('other', 'hey', null, 1, array[pg_temp.sid('c_ayman_family')], '6h', 'r1') $$, 'P0001', 'favor_body', 'body too short');
select throws_ok($$ select create_favor('other', 'need help please', null, 1, array[pg_temp.sid('c_ayman_family')], '1y', 'r1') $$, 'P0001', 'favor_expiry', 'bad expiry');
select is(create_favor('other', 'need help please', null, 1, array[pg_temp.sid('c_ayman_family')], '6h', 'r1'),
          create_favor('other', 'need help please', null, 1, array[pg_temp.sid('c_ayman_family')], '6h', 'r1'), 'idempotent request id');
select lives_ok($$ select create_favor('other', 'second request', null, 1, array[pg_temp.sid('c_ayman_family')], '6h', 'r2') $$, 'third open favor ok');
select throws_ok($$ select create_favor('other', 'fourth request', null, 1, array[pg_temp.sid('c_ayman_family')], '6h', 'r3') $$, 'P0001', 'favor_limit', 'max 3 open favors');
select ok(not exists(select 1 from favor_audience(array[pg_temp.sid('c_ayman_close')], 1) where account_id = pg_temp.acc('hany')), 'degree 1 excludes friends of friends');
select ok(exists(select 1 from favor_audience(array[pg_temp.sid('c_ayman_close')], 2) where account_id = pg_temp.acc('hany') and degree = 2), 'degree 2 reaches friends-of-friends who allow it');
select ok(not exists(select 1 from favor_audience(array[pg_temp.sid('c_ayman_close')], 2) where account_id = pg_temp.acc('sara') and degree = 2), 'privacy confirmed is never reached at degree 2');
select pg_temp.logout();

-- lifecycle: choose helper → reveal → hand-off value only to requester
select pg_temp.login('ayman');
select throws_ok($$ select choose_helper(pg_temp.sid('f_pediatrician'), pg_temp.acc('ahmed')) $$, 'P0001', 'not_found', 'cannot choose someone who said not me');
select lives_ok($$ select choose_helper(pg_temp.sid('f_pediatrician'), pg_temp.acc('sara')) $$, 'choose Sara');
select throws_ok($$ select reveal_contact(pg_temp.sid('f_pediatrician'), 'call') $$, 'P0001', 'forbidden', 'requester cannot reveal on behalf of helper');
select pg_temp.logout();
select pg_temp.login('sara');
select lives_ok($$ select reveal_contact(pg_temp.sid('f_pediatrician'), 'whatsapp') $$, 'helper reveals WhatsApp');
select pg_temp.logout();
select is((select status::text from favors where id = pg_temp.sid('f_pediatrician')), 'helped', 'favor marked helped');
select pg_temp.login('ayman');
select is(get_revealed_contact((select id from contact_reveals where favor_id = pg_temp.sid('f_pediatrician'))) ->> 'value', '+201000000003', 'requester gets only the revealed channel');
select ok(get_revealed_contact((select id from contact_reveals where favor_id = pg_temp.sid('f_pediatrician'))) ? 'value'
          and not (get_revealed_contact((select id from contact_reveals where favor_id = pg_temp.sid('f_pediatrician'))) ? 'email'), 'no other channel leaks');
select pg_temp.logout();
select pg_temp.login('ahmed');
select is(get_revealed_contact((select id from contact_reveals where favor_id = pg_temp.sid('f_pediatrician'))), null, 'third parties get nothing');
select pg_temp.logout();

-- contact disappears after expiry (shortened interval)
update contact_reveals set expires_at = now() - interval '1 second' where favor_id = pg_temp.sid('f_pediatrician');
select pg_temp.login('ayman');
select is(get_revealed_contact((select id from contact_reveals where favor_id = pg_temp.sid('f_pediatrician'))), null, 'expired reveal returns nothing');
select pg_temp.logout();
select lives_ok($$ select job_expire_reveals() $$, 'expire job runs');
select is((select count(*)::int from contact_reveals where favor_id = pg_temp.sid('f_pediatrician')), 0, 'expired reveals deleted');
update favors set expires_at = now() - interval '1 minute' where id = pg_temp.sid('f_alex');
select lives_ok($$ select job_expire_favors() $$, 'expire favors job runs');
select is((select status::text from favors where id = pg_temp.sid('f_alex')), 'expired', 'open favor past expiry → expired');

-- blocked users cannot see the favor
insert into blocks (blocker, blocked) values (pg_temp.acc('youssef'), pg_temp.acc('ayman'));
select pg_temp.login('ayman');
select ok(not exists(select 1 from favors where id = pg_temp.sid('f_alex')), 'blocked recipient no longer sees the favor');
select pg_temp.logout();

select * from finish();
rollback;

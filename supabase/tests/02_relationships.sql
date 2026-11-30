begin;
\ir helpers/setup.psql
select * from no_plan();

-- add_relative: private facts confirmed, links to real accounts pending
select pg_temp.login('ayman');
select lives_ok($$ select add_relative(pg_temp.per('ayman'), 'son', 'Adam', null, 2024, true) $$, 'add a minor son');
select is((select status::text from relationships r join people p on p.id = r.person_b
            where p.display_name = 'Adam' and r.person_a = pg_temp.per('ayman')), 'confirmed', 'own child link is a private confirmed fact');
select is((select status::text from relationships r join people p on p.id = r.person_b
            where p.display_name = 'Adam' and r.person_a = pg_temp.per('nour')), 'pending', 'co-parent link to a real account is pending');
select throws_ok($$ select add_relative(pg_temp.per('ayman'), 'friend', 'No gender') $$, 'P0001', 'gender_required', 'friend needs a gender');
select throws_ok($$ select add_relative(pg_temp.per('ayman'), 'brother', 'Kid', null, null, true) $$, 'P0001', 'minor_only_child', 'only children can be minors');
select throws_ok($$ select add_relative(pg_temp.per('ayman'), 'cousin', 'X') $$, 'P0001', 'invalid_relation', 'unknown relation rejected');
select pg_temp.logout();
select pg_temp.login('sara');
select throws_ok($$ select add_relative(pg_temp.per('hassan'), 'son', 'X') $$, 'P0001', 'not_found', 'cannot anchor on someone else''s placeholder');
-- direct insert can only propose
select throws_ok($$ insert into relationships (person_a, person_b, type, status, proposed_by) values (pg_temp.per('sara'), pg_temp.per('lina'), 'friend', 'confirmed', pg_temp.acc('sara')) $$, '42501', null, 'cannot insert a confirmed link directly');
select throws_ok($$ update relationships set status = 'confirmed' where proposed_by = pg_temp.acc('omark') $$, '42501', null, 'cannot update a relationship directly');
select pg_temp.logout();

-- respond_relationship: only the non-proposing side
select pg_temp.login('omark');
select throws_ok($$ select respond_relationship((select id from relationships where proposed_by = pg_temp.acc('omark')), 'confirm') $$, 'P0001', 'forbidden', 'proposer cannot confirm own proposal');
select pg_temp.logout();
select pg_temp.login('sara');
select throws_ok($$ select respond_relationship((select r.id from relationships r where r.proposed_by = pg_temp.acc('omark')), 'confirm') $$, 'P0001', 'not_found', 'third party cannot even see it');
select pg_temp.logout();
select pg_temp.login('ayman');
select lives_ok($$ select respond_relationship((select id from relationships where proposed_by = pg_temp.acc('karim')), 'confirm') $$, 'responder confirms');
select is((select status::text from relationships where person_b = pg_temp.per('karim')), 'confirmed', 'link confirmed');
select ok(exists(select 1 from people where id = pg_temp.per('karim')), 'confirmed link makes the person visible');
select lives_ok($$ select respond_relationship((select id from relationships where proposed_by = pg_temp.acc('omark')), 'correct', 'friend') $$, 'responder corrects');
select pg_temp.logout();
select is((select type::text from relationships where person_a = pg_temp.per('omark')), 'friend', 'type corrected');
select is((select proposed_by from relationships where person_a = pg_temp.per('omark')), pg_temp.acc('ayman'), 'correction is now proposed by the corrector');
select pg_temp.login('omark');
select lives_ok($$ select respond_relationship((select id from relationships where person_a = pg_temp.per('omark')), 'decline') $$, 'original proposer can decline the correction');
select throws_ok($$ select respond_relationship((select id from relationships where person_a = pg_temp.per('omark')), 'confirm') $$, 'P0001', 'not_pending', 'cannot answer twice');
select pg_temp.logout();

-- declined links never resurrect
select pg_temp.login('ayman');
select throws_ok($$ select link_existing(pg_temp.per('omark'), pg_temp.per('ayman'), 'friend') $$, 'P0001', 'not_found', 'after a decline the person is no longer visible, so no re-proposal');
select pg_temp.logout();

-- notifications are private
select pg_temp.login('sara');
select is((select count(*)::int from notifications where account_id <> pg_temp.acc('sara')), 0, 'sees only own notifications');
select pg_temp.logout();

select * from finish();
rollback;

begin;
\ir helpers/setup.psql
select * from no_plan();

select pg_temp.login('ayman');
select is((select string_agg(x ->> 'step', ',') from jsonb_array_elements(relation_path(pg_temp.per('youssef'))) x), 'parent,sibling,child', 'cousin path F-B-S');
select is((select string_agg(x ->> 'step', ',') from jsonb_array_elements(relation_path(pg_temp.per('mariam'))) x), 'parent,sibling,child', 'maternal cousin path M-Z-D');
select is((select string_agg(x ->> 'step', ',') from jsonb_array_elements(relation_path(pg_temp.per('hany'))) x), 'parent,sibling,child,friend', 'friend of cousin');
select is(relation_path(pg_temp.per('karim')), null, 'pending links are never used in paths');
select is(jsonb_array_length(relation_path(pg_temp.per('ayman'))), 0, 'path to self is empty');
select is((scan_relate('QRSARA0003') ->> 'person_id')::uuid, pg_temp.per('sara'), 'scan a QR token');
select throws_ok($$ select scan_relate('nope') $$, 'P0001', 'qr_invalid', 'invalid QR token');
select pg_temp.logout();

-- masking: Youssef can't see Ayman's placeholders
select pg_temp.login('youssef');
select is(relation_path(pg_temp.per('ayman')) -> 0 ->> 'display_name', null, 'hidden people are returned as null');
select is(relation_path(pg_temp.per('ayman')) -> 2 ->> 'display_name', 'Ayman Assem', 'visible target keeps its name');
select pg_temp.logout();

-- onboarding
insert into auth.users (id, phone) values ('00000000-0000-4000-a000-0000000000bb', '201088888888');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000bb"}', true);
set local role authenticated;
select throws_ok($$ select complete_onboarding('Kid', 'male', 2012, null, 'ar', 'confirmed', false) $$, 'P0001', 'adult_required', '18+ gate');
select isnt(complete_onboarding('New Person', 'female', 1990, 'Giza', 'en', 'confirmed', true), null, 'onboarding creates a person');
select is((select count(*)::int from circles), 3, 'default circles created');
select is(complete_onboarding('New Person', 'female', 1990, 'Giza', 'en', 'confirmed', true),
          (select person_id from accounts), 'onboarding is idempotent');
select ok((select phone from private_contacts) = '+201088888888', 'signup trigger stored the phone privately');
reset role;

-- export excludes other people's private fields
select pg_temp.login('youssef');
select ok(export_my_data()::text not like '%201000000001%', 'export has no other user''s phone');
select ok(export_my_data() ? 'relationships', 'export lists my relationships');
select pg_temp.logout();

-- reminders & moments
select pg_temp.login('ayman');
select lives_ok($$ select set_reminder(pg_temp.per('khaled'), 30) $$, 'set reminder');
select lives_ok($$ select log_contact(pg_temp.per('khaled')) $$, 'log contact');
select is((select next_due from reminders where person_id = pg_temp.per('khaled')), current_date + 30, 'next due moved');
select lives_ok($$ select post_moment('birth', pg_temp.per('salma')) $$, 'post a moment');
select pg_temp.logout();
select lives_ok($$ select job_due_reminders() $$, 'due reminders job runs');
select ok(exists(select 1 from notifications where kind = 'reminder' and account_id = pg_temp.acc('ayman')), 'due reminder creates a notification');

-- delete account: requires re-auth, removes person + placeholders, keeps claimed people
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.acc('ayman'), 'amr', json_build_array(json_build_object('method','otp','timestamp', 1)))::text, true);
set local role authenticated;
select throws_ok($$ select delete_my_account() $$, 'P0001', 'reauth_required', 'stale sign-in must re-authenticate');
reset role;
select pg_temp.login('ayman');
select lives_ok($$ select delete_my_account() $$, 'delete my account');
select pg_temp.logout();
select ok(not exists(select 1 from accounts where id = pg_temp.acc('ayman')), 'account gone');
select ok(not exists(select 1 from people where id in (pg_temp.per('ayman'), pg_temp.per('hassan'), pg_temp.per('yassin'))), 'person and placeholders gone');
select ok(exists(select 1 from people where id = pg_temp.per('sara')), 'people who claimed their row keep it');
select ok(not exists(select 1 from relationships where pg_temp.per('ayman') in (person_a, person_b)), 'links gone');

select * from finish();
rollback;

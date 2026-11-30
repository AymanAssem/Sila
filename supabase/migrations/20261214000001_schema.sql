-- Sila schema (plan §5.1–5.2). Every table has RLS enabled in this migration;
-- policies live in 20261214000003_rls.sql.

create extension if not exists pgcrypto with schema extensions;

create type privacy_level as enum ('only_me', 'confirmed', 'friends_of_friends');
create type gender as enum ('male', 'female');
create type rel_type as enum ('parent', 'spouse', 'sibling', 'friend', 'colleague', 'neighbor', 'other');
create type rel_status as enum ('pending', 'confirmed', 'declined');
create type circle_kind as enum ('family', 'friends', 'work', 'custom');
create type favor_category as enum ('travel', 'local_help', 'work', 'paperwork', 'other');
create type favor_status as enum ('open', 'helped', 'expired', 'cancelled');
create type favor_answer as enum ('can_help', 'know_someone', 'not_me');
create type contact_channel as enum ('call', 'whatsapp', 'email');

-- One row per signed-in user. id = auth.users.id
create table accounts (
  id uuid primary key references auth.users on delete cascade,
  person_id uuid unique,
  language text not null default 'ar' check (language in ('ar', 'en')),
  privacy privacy_level not null default 'confirmed',
  is_adult_confirmed boolean not null default false,
  qr_token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  qr_rotated_at timestamptz not null default now(),
  notify jsonb not null default '{"push": false, "favors": true, "reminders": true, "moments": true}',
  created_at timestamptz not null default now()
);

-- Anyone in a tree: a real user (account_id set) or a placeholder (account_id null)
create table people (
  id uuid primary key default gen_random_uuid(),
  account_id uuid unique references accounts on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 80),
  gender gender not null,
  birth_year int check (birth_year between 1880 and 2100),
  is_minor boolean not null default false,
  is_deceased boolean not null default false,
  city text check (char_length(city) <= 60),
  photo_path text,
  created_by uuid not null references accounts on delete cascade,
  created_at timestamptz not null default now(),
  constraint minors_are_placeholders check (not is_minor or account_id is null),
  constraint minors_have_no_photo check (not is_minor or photo_path is null)
);
alter table accounts add constraint accounts_person_fk foreign key (person_id) references people on delete set null;

-- Private contact info: readable only by the owner; shared via get_revealed_contact()
create table private_contacts (
  account_id uuid primary key references accounts on delete cascade,
  phone text,
  whatsapp text,
  email text
);

-- Directed for parent (person_a is parent of person_b); symmetric types any order.
create table relationships (
  id uuid primary key default gen_random_uuid(),
  person_a uuid not null references people on delete cascade,
  person_b uuid not null references people on delete cascade,
  type rel_type not null,
  status rel_status not null default 'pending',
  custom_label text check (char_length(custom_label) <= 40),
  proposed_by uuid references accounts on delete set null,
  hidden_by uuid[] not null default '{}',
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  check (person_a <> person_b),
  unique (person_a, person_b, type)
);

create table circles (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references accounts on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind circle_kind not null default 'custom',
  created_at timestamptz not null default now()
);

create table circle_members (
  circle_id uuid references circles on delete cascade,
  person_id uuid references people on delete cascade,
  primary key (circle_id, person_id)
);

create table invites (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  person_id uuid not null references people on delete cascade,
  created_by uuid not null references accounts on delete cascade,
  sent_to_phone text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  used_at timestamptz,
  used_by uuid references accounts on delete set null
);

create table favors (
  id uuid primary key default gen_random_uuid(),
  request_id text,
  requester uuid not null references accounts on delete cascade,
  category favor_category not null,
  body text not null check (char_length(body) between 5 and 280),
  city text check (char_length(city) <= 60),
  max_degree int not null default 1 check (max_degree in (1, 2)),
  expires_at timestamptz not null,
  status favor_status not null default 'open',
  helper uuid references accounts on delete set null,
  created_at timestamptz not null default now(),
  unique (requester, request_id)
);

create table favor_circles (
  favor_id uuid references favors on delete cascade,
  circle_id uuid references circles on delete cascade,
  primary key (favor_id, circle_id)
);

create table favor_recipients (
  favor_id uuid references favors on delete cascade,
  account_id uuid references accounts on delete cascade,
  degree int not null check (degree in (1, 2)),
  primary key (favor_id, account_id)
);

create table favor_answers (
  favor_id uuid references favors on delete cascade,
  responder uuid references accounts on delete cascade,
  answer favor_answer not null,
  created_at timestamptz not null default now(),
  primary key (favor_id, responder)
);

create table contact_reveals (
  id uuid primary key default gen_random_uuid(),
  favor_id uuid references favors on delete cascade,
  from_account uuid not null references accounts on delete cascade,
  to_account uuid not null references accounts on delete cascade,
  channel contact_channel not null,
  expires_at timestamptz not null default now() + interval '24 hours'
);

create table reminders (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references accounts on delete cascade,
  person_id uuid not null references people on delete cascade,
  every_days int not null check (every_days in (7, 14, 30, 60, 90)),
  last_contacted date,
  next_due date not null,
  unique (owner, person_id)
);

create table family_moments (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('birth', 'marriage', 'passing')),
  person_id uuid not null references people on delete cascade,
  created_by uuid not null references accounts on delete cascade,
  created_at timestamptz not null default now()
);

create table blocks (
  blocker uuid references accounts on delete cascade,
  blocked uuid references accounts on delete cascade,
  created_at timestamptz default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references accounts on delete set null,
  target_account uuid references accounts on delete set null,
  target_favor uuid references favors on delete set null,
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz default now()
);

create table push_tokens (
  account_id uuid references accounts on delete cascade,
  platform text not null check (platform in ('web', 'android', 'ios')),
  token text not null,
  created_at timestamptz default now(),
  primary key (account_id, token)
);

-- In-app "Waiting for you" items. Not messages.
create table notifications (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts on delete cascade,
  kind text not null check (kind in ('confirm_request', 'relationship_confirmed', 'favor', 'favor_answer', 'helper_chosen', 'reveal', 'reminder', 'moment', 'invite_claimed')),
  ref_id uuid,
  read_at timestamptz,
  created_at timestamptz default now()
);

-- Indexes: every foreign key + hot filters (plan §5.2)
create index on people (created_by);
create index on relationships (person_a);
create index on relationships (person_b);
create index on relationships (status);
create index on relationships (proposed_by);
create index on circles (owner);
create index on circle_members (person_id);
create index on invites (person_id);
create index on invites (created_by);
create index on invites (used_by);
create index on favors (requester);
create index on favors (helper);
create index on favors (status, expires_at);
create index on favor_circles (circle_id);
create index on favor_recipients (account_id);
create index on favor_answers (responder);
create index on contact_reveals (favor_id);
create index on contact_reveals (from_account);
create index on contact_reveals (to_account);
create index on contact_reveals (expires_at);
create index on reminders (person_id);
create index on reminders (next_due);
create index on family_moments (person_id);
create index on family_moments (created_by);
create index on blocks (blocked);
create index on reports (reporter);
create index on reports (target_account);
create index on reports (target_favor);
create index on notifications (account_id, read_at);

-- RLS on EVERY table, default deny.
alter table accounts enable row level security;
alter table people enable row level security;
alter table private_contacts enable row level security;
alter table relationships enable row level security;
alter table circles enable row level security;
alter table circle_members enable row level security;
alter table invites enable row level security;
alter table favors enable row level security;
alter table favor_circles enable row level security;
alter table favor_recipients enable row level security;
alter table favor_answers enable row level security;
alter table contact_reveals enable row level security;
alter table reminders enable row level security;
alter table family_moments enable row level security;
alter table blocks enable row level security;
alter table reports enable row level security;
alter table push_tokens enable row level security;
alter table notifications enable row level security;

-- Signup trigger: auth.users insert → accounts row (+ empty private contacts with the phone/email).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into accounts (id) values (new.id) on conflict do nothing;
  insert into private_contacts (account_id, phone, whatsapp, email)
  values (new.id, '+' || nullif(ltrim(coalesce(new.phone, ''), '+'), ''), '+' || nullif(ltrim(coalesce(new.phone, ''), '+'), ''), new.email)
  on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

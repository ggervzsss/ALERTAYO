-- ALERTAYO core schema.
--
-- Security model: every table has row-level security enabled. Apart from the
-- public barangay list and each user's own profile, tables have NO policies,
-- so the Data API cannot read or write them directly. All access goes through
-- the SECURITY DEFINER functions in the API migration, which check the
-- caller's role (from public.profiles) before reading or changing anything.

create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;

-- ---------------------------------------------------------------- barangays

create table public.barangays (
  id   text primary key,
  name text not null unique,
  lat  double precision not null,
  lng  double precision not null
);
alter table public.barangays enable row level security;
create policy "Barangays are readable by everyone"
  on public.barangays for select to anon, authenticated using (true);

-- ---------------------------------------------------------------- profiles

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        text not null default 'resident'
              check (role in ('resident', 'barangay', 'city', 'responder')),
  full_name   text not null check (char_length(full_name) between 1 and 120),
  title       text,
  barangay_id text references public.barangays (id),
  phone       text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  constraint barangay_staff_needs_barangay check (role <> 'barangay' or barangay_id is not null)
);
alter table public.profiles enable row level security;
create policy "Users read their own profile"
  on public.profiles for select to authenticated using (id = (select auth.uid()));

-- New accounts are always residents. Staff roles are only granted by the
-- city operations account (see the accounts edge function).
create function app_private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_brgy text := nullif(trim(new.raw_user_meta_data ->> 'barangay_id'), '');
begin
  if v_brgy is not null and not exists (select 1 from public.barangays b where b.id = v_brgy) then
    v_brgy := null;
  end if;
  insert into public.profiles (id, role, full_name, barangay_id, phone)
  values (
    new.id,
    'resident',
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    v_brgy,
    nullif(trim(new.raw_user_meta_data ->> 'phone'), '')
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function app_private.handle_new_user();

-- ---------------------------------------------------------------- incidents

create sequence public.incident_ref_seq;

create table public.incidents (
  id                    uuid primary key default gen_random_uuid(),
  reference_no          text not null unique,
  client_submission_id  text not null unique,
  owner_id              uuid references public.profiles (id) on delete set null,
  source                text not null check (source in ('resident_app', 'assistance_desk')),
  entered_by_id         uuid references public.profiles (id) on delete set null,
  entered_by_name       text not null,
  assisted_person_alias text,
  category              text not null
                        check (category in ('flooding', 'blocked_road', 'damaged_infrastructure', 'assistance_request')),
  description           text not null,
  barangay_id           text not null references public.barangays (id),
  location_text         text not null,
  pin                   jsonb,
  needs_assistance      boolean not null,
  assistance_details    text not null default '',
  photo_status          text not null default 'none' check (photo_status in ('none', 'pending_upload', 'received')),
  photo_path            text,
  photo_name            text,
  photo_type            text,
  photo_size            integer,
  verification          text not null default 'unverified' check (verification in ('unverified', 'verified', 'disputed')),
  response              text not null default 'new'
                        check (response in ('new', 'acknowledged', 'assigned', 'in_progress', 'resolved')),
  priority              text not null default 'unassessed' check (priority in ('unassessed', 'routine', 'urgent')),
  reported_at           timestamptz not null,
  received_at           timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index incidents_owner_idx on public.incidents (owner_id);
create index incidents_barangay_idx on public.incidents (barangay_id);
create index incidents_entered_by_idx on public.incidents (entered_by_id);
create index incidents_updated_idx on public.incidents (updated_at desc);
alter table public.incidents enable row level security;

create table public.assignments (
  id               uuid primary key default gen_random_uuid(),
  incident_id      uuid not null references public.incidents (id) on delete cascade,
  responder_id     uuid references public.profiles (id) on delete set null,
  responder_name   text not null,
  assigned_by_id   uuid references public.profiles (id) on delete set null,
  assigned_by_name text not null,
  assigned_at      timestamptz not null default now(),
  instructions     text,
  ended_at         timestamptz,
  end_reason       text check (end_reason in ('reassigned', 'resolved'))
);
create index assignments_incident_idx on public.assignments (incident_id);
create index assignments_active_responder_idx on public.assignments (responder_id) where ended_at is null;
create index assignments_assigned_by_idx on public.assignments (assigned_by_id);
alter table public.assignments enable row level security;

-- Append-only activity log. The API never updates or deletes events.
create table public.incident_events (
  id          uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents (id) on delete cascade,
  at          timestamptz not null default clock_timestamp(),
  actor_id    uuid references public.profiles (id) on delete set null,
  actor_name  text not null,
  actor_role  text not null,
  type        text not null check (type in ('received', 'photo_received', 'acknowledged', 'verification_changed',
                                            'priority_changed', 'assigned', 'progress', 'note', 'resolved')),
  note        text,
  visibility  text not null check (visibility in ('resident', 'internal')),
  data        jsonb not null default '{}'::jsonb
);
create index incident_events_incident_idx on public.incident_events (incident_id, at);
create index incident_events_actor_idx on public.incident_events (actor_id);
alter table public.incident_events enable row level security;

-- ---------------------------------------------------------------- advisories

create table public.advisories (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  message             text not null,
  level               text not null check (level in ('information', 'caution', 'warning', 'urgent')),
  affected_areas      text[] not null default '{}',
  source_label        text not null,
  recommended_actions text[] not null default '{}',
  issued_at           timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  status              text not null default 'active' check (status in ('active', 'superseded')),
  supersedes_id       uuid references public.advisories (id),
  superseded_by_id    uuid references public.advisories (id),
  change_summary      text,
  created_by_id       uuid references public.profiles (id) on delete set null,
  created_by_name     text not null
);
create index advisories_supersedes_idx on public.advisories (supersedes_id);
create index advisories_superseded_by_idx on public.advisories (superseded_by_id);
create index advisories_created_by_idx on public.advisories (created_by_id);
alter table public.advisories enable row level security;

-- ---------------------------------------------------------------- evacuation centers

create table public.evacuation_centers (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  barangay_id     text not null references public.barangays (id),
  address_label   text not null,
  lat             double precision not null,
  lng             double precision not null,
  capacity        integer not null check (capacity >= 0),
  occupancy       integer not null default 0 check (occupancy >= 0),
  status          text not null default 'standby' check (status in ('open', 'full', 'standby', 'closed')),
  resources       jsonb not null default '[]'::jsonb,
  needs           text[] not null default '{}',
  notes           text not null default '',
  updated_at      timestamptz not null default now(),
  updated_by_id   uuid references public.profiles (id) on delete set null,
  updated_by_name text not null default 'Operations',
  constraint occupancy_within_capacity check (occupancy <= capacity)
);
create index evacuation_centers_barangay_idx on public.evacuation_centers (barangay_id);
create index evacuation_centers_updated_by_idx on public.evacuation_centers (updated_by_id);
alter table public.evacuation_centers enable row level security;

create index profiles_barangay_idx on public.profiles (barangay_id);

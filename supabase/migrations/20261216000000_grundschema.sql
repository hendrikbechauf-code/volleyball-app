-- Grundschema der Volleyball-App (Version 1)
-- Mandantenfähig: Verein > Team > Mitgliedschaft. Rechte über Row Level Security.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Vereine und Teams
-- ---------------------------------------------------------------------------

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand_key text unique,           -- passt zu brand.config.js (White-Label)
  logo_url text,
  primary_color text,
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null,              -- z. B. "1. Herren"
  season text,                     -- z. B. "2026/27"
  league_name text,                -- z. B. "Bezirksliga"
  league_url text,                 -- SAMS-Seite der Staffel
  balances_visible boolean not null default true,  -- Salden für alle sichtbar
  default_stats_mode text not null default 'count' check (default_stats_mode in ('count', 'contact')),
  rsvp_deadline_hours integer not null default 24,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Personen und Rollen
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text,
  phone text,
  emergency_contact text,
  created_at timestamptz not null default now()
);

create type public.team_role as enum ('admin', 'trainer', 'treasurer', 'player', 'guest');
create type public.position as enum ('setter', 'outside', 'opposite', 'middle', 'libero');
create type public.member_status as enum ('active', 'injured', 'paused');

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  roles public.team_role[] not null default array['player']::public.team_role[],
  jersey_number smallint,
  position public.position,
  status public.member_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (team_id, user_id)
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  code text not null unique default encode(gen_random_bytes(6), 'hex'),
  roles public.team_role[] not null default array['player']::public.team_role[],
  expires_at timestamptz not null default now() + interval '14 days',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Termine und Antworten
-- ---------------------------------------------------------------------------

create type public.event_kind as enum ('training', 'league_match', 'cup_match', 'tournament', 'team_event');
create type public.rsvp_status as enum ('yes', 'no', 'maybe');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  kind public.event_kind not null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  meeting_point text,
  rsvp_deadline timestamptz,
  series_id uuid,                  -- gleiche ID für alle Termine einer Serie
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create index events_team_start on public.events (team_id, starts_at);

create table public.rsvps (
  event_id uuid not null references public.events (id) on delete cascade,
  membership_id uuid not null references public.memberships (id) on delete cascade,
  status public.rsvp_status not null,
  reason text,
  updated_at timestamptz not null default now(),
  primary key (event_id, membership_id)
);

-- ---------------------------------------------------------------------------
-- Spiele und Statistik
-- ---------------------------------------------------------------------------

create table public.matches (
  event_id uuid primary key references public.events (id) on delete cascade,
  opponent text not null,
  is_home boolean not null default true,
  stats_mode text not null default 'count' check (stats_mode in ('count', 'contact')),
  sets_won smallint,
  sets_lost smallint,
  coach_notes text
);

create table public.match_sets (
  event_id uuid not null references public.matches (event_id) on delete cascade,
  set_number smallint not null check (set_number between 1 and 5),
  points_for smallint not null,
  points_against smallint not null,
  primary key (event_id, set_number)
);

-- Zähl-Modus: Ereignisse pro Spieler und Satz
create type public.stat_event as enum (
  'serve_ace', 'serve_error', 'serve_in',
  'reception_good', 'reception_ok', 'reception_error',
  'attack_kill', 'attack_error', 'attack_in_play',
  'block_point', 'block_touch',
  'opponent_error'
);

create table public.stat_counts (
  event_id uuid not null references public.matches (event_id) on delete cascade,
  set_number smallint not null check (set_number between 1 and 5),
  membership_id uuid references public.memberships (id) on delete set null,  -- leer = Teamwert (z. B. Gegnerfehler)
  stat public.stat_event not null,
  count integer not null default 0 check (count >= 0),
  id uuid primary key default gen_random_uuid(),
  unique nulls not distinct (event_id, set_number, membership_id, stat)
);

-- Kontakt-Modus: jeder Ballkontakt einzeln
create type public.skill as enum ('serve', 'reception', 'set', 'attack', 'block', 'dig');

create table public.stat_contacts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.matches (event_id) on delete cascade,
  set_number smallint not null check (set_number between 1 and 5),
  rotation smallint check (rotation between 1 and 6),
  score_for smallint,
  score_against smallint,
  membership_id uuid references public.memberships (id) on delete set null,
  skill public.skill not null,
  rating smallint not null check (rating between 0 and 3),   -- 0 = Fehler, 3 = perfekt / Punkt
  recorded_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Mannschaftskasse
-- ---------------------------------------------------------------------------

create type public.fine_source as enum ('referee', 'team');   -- Schiedsgericht oder teamintern
create type public.ledger_kind as enum ('fee', 'fine', 'deposit', 'expense');

create table public.fine_catalog (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  label text not null,             -- z. B. "Training nicht abgesagt"
  amount_cents integer not null check (amount_cents >= 0),
  source public.fine_source not null default 'team',
  active boolean not null default true
);

-- Vorzeichen: Forderungen an Spieler (Beitrag, Strafe) positiv, Einzahlungen negativ.
-- Ausgaben der Kasse ohne Spieler (membership_id leer).
create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  membership_id uuid references public.memberships (id) on delete set null,
  kind public.ledger_kind not null,
  amount_cents integer not null check (amount_cents > 0),
  fine_id uuid references public.fine_catalog (id) on delete set null,
  fine_source public.fine_source,
  booked_on date not null default current_date,
  note text,
  receipt_url text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  check (kind <> 'expense' or membership_id is null),
  check (kind = 'fine' or fine_source is null)
);

create index ledger_team on public.ledger_entries (team_id, booked_on);

-- Saldo pro Mitglied: positiv = schuldet der Kasse Geld
create view public.member_balances with (security_invoker = true) as
select
  m.team_id,
  m.id as membership_id,
  coalesce(sum(case when l.kind in ('fee', 'fine') then l.amount_cents
                    when l.kind = 'deposit' then -l.amount_cents
                    else 0 end), 0)::integer as balance_cents
from public.memberships m
left join public.ledger_entries l on l.membership_id = m.id
group by m.team_id, m.id;

-- Kassenstand: Einzahlungen minus Ausgaben
create view public.team_cash with (security_invoker = true) as
select
  t.id as team_id,
  coalesce(sum(case when l.kind = 'deposit' then l.amount_cents
                    when l.kind = 'expense' then -l.amount_cents
                    else 0 end), 0)::integer as cash_cents
from public.teams t
left join public.ledger_entries l on l.team_id = t.id
group by t.id;

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen für Rechte
-- ---------------------------------------------------------------------------

create function public.has_team_role(p_team uuid, p_roles public.team_role[])
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where team_id = p_team and user_id = auth.uid() and roles && p_roles
  );
$$;

create function public.is_team_member(p_team uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.memberships where team_id = p_team and user_id = auth.uid()
  );
$$;

create function public.team_of_membership(p_membership uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select team_id from public.memberships where id = p_membership;
$$;

create function public.team_of_event(p_event uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select team_id from public.events where id = p_event;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.clubs enable row level security;
alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table public.events enable row level security;
alter table public.rsvps enable row level security;
alter table public.matches enable row level security;
alter table public.match_sets enable row level security;
alter table public.stat_counts enable row level security;
alter table public.stat_contacts enable row level security;
alter table public.fine_catalog enable row level security;
alter table public.ledger_entries enable row level security;

-- Vereine: sichtbar für Mitglieder eines seiner Teams
create policy clubs_read on public.clubs for select
  using (exists (select 1 from public.teams t where t.club_id = clubs.id and public.is_team_member(t.id)));

-- Teams
create policy teams_read on public.teams for select using (public.is_team_member(id));
create policy teams_admin on public.teams for update
  using (public.has_team_role(id, array['admin']::public.team_role[]));

-- Profile: eigenes Profil bearbeiten, Profile von Teamkollegen lesen
create policy profiles_self on public.profiles for all
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_teammates on public.profiles for select
  using (exists (
    select 1 from public.memberships mine
    join public.memberships theirs on theirs.team_id = mine.team_id
    where mine.user_id = auth.uid() and theirs.user_id = profiles.id
  ));

-- Mitgliedschaften
create policy memberships_read on public.memberships for select using (public.is_team_member(team_id));
create policy memberships_admin on public.memberships for all
  using (public.has_team_role(team_id, array['admin']::public.team_role[]))
  with check (public.has_team_role(team_id, array['admin']::public.team_role[]));

-- Einladungen: nur Admins
create policy invites_admin on public.invites for all
  using (public.has_team_role(team_id, array['admin']::public.team_role[]))
  with check (public.has_team_role(team_id, array['admin']::public.team_role[]));

-- Termine: alle Mitglieder lesen, Trainer und Admins schreiben
create policy events_read on public.events for select using (public.is_team_member(team_id));
create policy events_write on public.events for all
  using (public.has_team_role(team_id, array['admin', 'trainer']::public.team_role[]))
  with check (public.has_team_role(team_id, array['admin', 'trainer']::public.team_role[]));

-- Antworten: alle lesen, jeder schreibt die eigene; Trainer/Admin dürfen für andere eintragen
create policy rsvps_read on public.rsvps for select
  using (public.is_team_member(public.team_of_event(event_id)));
create policy rsvps_write on public.rsvps for all
  using (
    exists (select 1 from public.memberships m where m.id = membership_id and m.user_id = auth.uid())
    or public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[])
  )
  with check (
    (exists (select 1 from public.memberships m where m.id = membership_id and m.user_id = auth.uid())
     or public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]))
    and public.team_of_membership(membership_id) = public.team_of_event(event_id)
  );

-- Spiele und Statistik: alle lesen, Trainer/Admin schreiben.
-- Erfassen am Spielfeldrand durch andere Mitglieder folgt später über eine eigene Rolle.
create policy matches_read on public.matches for select
  using (public.is_team_member(public.team_of_event(event_id)));
create policy matches_write on public.matches for all
  using (public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]))
  with check (public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]));

create policy match_sets_read on public.match_sets for select
  using (public.is_team_member(public.team_of_event(event_id)));
create policy match_sets_write on public.match_sets for all
  using (public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]))
  with check (public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]));

create policy stat_counts_read on public.stat_counts for select
  using (public.is_team_member(public.team_of_event(event_id)));
create policy stat_counts_write on public.stat_counts for all
  using (public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]))
  with check (public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]));

create policy stat_contacts_read on public.stat_contacts for select
  using (public.is_team_member(public.team_of_event(event_id)));
create policy stat_contacts_write on public.stat_contacts for all
  using (public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]))
  with check (public.has_team_role(public.team_of_event(event_id), array['admin', 'trainer']::public.team_role[]));

-- Strafenkatalog: alle lesen, nur Admins legen Strafen und Beträge fest
create policy fine_catalog_read on public.fine_catalog for select using (public.is_team_member(team_id));
create policy fine_catalog_admin on public.fine_catalog for all
  using (public.has_team_role(team_id, array['admin']::public.team_role[]))
  with check (public.has_team_role(team_id, array['admin']::public.team_role[]));

-- Buchungen: Admin und Kassenwart schreiben. Lesen: eigene immer,
-- alle nur wenn das Team Salden sichtbar hat oder man Admin/Kassenwart ist.
create policy ledger_read on public.ledger_entries for select
  using (
    public.has_team_role(team_id, array['admin', 'treasurer']::public.team_role[])
    or exists (select 1 from public.memberships m where m.id = membership_id and m.user_id = auth.uid())
    or (public.is_team_member(team_id)
        and exists (select 1 from public.teams t where t.id = team_id and t.balances_visible))
  );
create policy ledger_write on public.ledger_entries for all
  using (public.has_team_role(team_id, array['admin', 'treasurer']::public.team_role[]))
  with check (
    public.has_team_role(team_id, array['admin', 'treasurer']::public.team_role[])
    and (membership_id is null or public.team_of_membership(membership_id) = team_id)
  );

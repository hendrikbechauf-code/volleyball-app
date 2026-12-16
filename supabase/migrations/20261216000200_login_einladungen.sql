-- Anmeldung und Einladungen
-- 1. Profil wird beim ersten Login automatisch angelegt.
-- 2. create_team: legt Verein (oder nutzt bestehenden) und Team an, Ersteller wird Admin.
-- 3. accept_invite: tritt mit Einladungscode einem Team bei.

create function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1), 'Neues Mitglied')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Team anlegen; der Aufrufer wird Admin und Spieler.
create function public.create_team(p_club_name text, p_team_name text, p_brand_key text default null)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_club uuid;
  v_team uuid;
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet' using errcode = '28000';
  end if;
  if coalesce(trim(p_club_name), '') = '' or coalesce(trim(p_team_name), '') = '' then
    raise exception 'Vereins- und Teamname sind Pflicht' using errcode = '22023';
  end if;

  -- Bestehenden Verein nur nutzen, wenn der Aufrufer dort schon Admin eines Teams ist.
  select c.id into v_club
  from public.clubs c
  join public.teams t on t.club_id = c.id
  join public.memberships m on m.team_id = t.id
  where lower(c.name) = lower(trim(p_club_name))
    and m.user_id = auth.uid()
    and 'admin' = any (m.roles)
  limit 1;

  if v_club is null then
    insert into public.clubs (name, brand_key)
    values (trim(p_club_name), p_brand_key)
    returning id into v_club;
  end if;

  insert into public.teams (club_id, name)
  values (v_club, trim(p_team_name))
  returning id into v_team;

  insert into public.memberships (team_id, user_id, roles)
  values (v_team, auth.uid(), array['admin', 'player']::public.team_role[]);

  return v_team;
end;
$$;

-- Einladung annehmen; gibt die Team-ID zurück.
create function public.accept_invite(p_code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_invite public.invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet' using errcode = '28000';
  end if;

  select * into v_invite
  from public.invites
  where code = lower(trim(p_code)) and expires_at > now();

  if not found then
    raise exception 'Einladungscode ungültig oder abgelaufen' using errcode = 'P0002';
  end if;

  insert into public.memberships (team_id, user_id, roles)
  values (v_invite.team_id, auth.uid(), v_invite.roles)
  on conflict (team_id, user_id) do nothing;

  return v_invite.team_id;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;
revoke execute on function public.create_team(text, text, text) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.create_team(text, text, text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;

-- Admins dürfen auch Profile von Teammitgliedern lesen, die gerade beigetreten sind
-- (bereits über profiles_teammates abgedeckt). Eigene Mitgliedschaft immer lesbar:
create policy memberships_self on public.memberships for select using (user_id = auth.uid());

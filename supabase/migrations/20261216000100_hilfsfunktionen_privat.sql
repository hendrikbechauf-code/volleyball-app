-- Rechte-Hilfsfunktionen aus der öffentlichen API nehmen (Supabase-Sicherheitshinweis 0028/0029).
-- Die Policies verweisen per OID auf die Funktionen und laufen nach dem Verschieben unverändert weiter.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.has_team_role(uuid, public.team_role[]) set schema private;
alter function public.is_team_member(uuid) set schema private;
alter function public.team_of_membership(uuid) set schema private;
alter function public.team_of_event(uuid) set schema private;

revoke execute on function private.has_team_role(uuid, public.team_role[]) from public, anon;
revoke execute on function private.is_team_member(uuid) from public, anon;
revoke execute on function private.team_of_membership(uuid) from public, anon;
revoke execute on function private.team_of_event(uuid) from public, anon;

grant execute on function private.has_team_role(uuid, public.team_role[]) to authenticated;
grant execute on function private.is_team_member(uuid) to authenticated;
grant execute on function private.team_of_membership(uuid) to authenticated;
grant execute on function private.team_of_event(uuid) to authenticated;

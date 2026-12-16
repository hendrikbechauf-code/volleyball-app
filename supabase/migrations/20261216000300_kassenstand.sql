-- Kassenstand für alle Teammitglieder richtig berechnen, auch wenn Salden ausgeblendet sind.
-- Die View team_cash sah nur die Buchungen, die der Nutzer lesen darf.

drop view if exists public.team_cash;

create function public.team_cash(p_team uuid)
returns integer
language sql stable security definer set search_path = public
as $$
  select case when private.is_team_member(p_team) then
    coalesce(sum(case when kind = 'deposit' then amount_cents
                      when kind = 'expense' then -amount_cents
                      else 0 end), 0)::integer
  end
  from public.ledger_entries
  where team_id = p_team;
$$;

revoke execute on function public.team_cash(uuid) from public, anon;
grant execute on function public.team_cash(uuid) to authenticated;

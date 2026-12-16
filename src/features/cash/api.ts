import { supabase } from '@/lib/supabase';

export type LedgerKind = 'fee' | 'fine' | 'deposit' | 'expense';
export type FineSource = 'referee' | 'team';

export const ledgerKindLabels: Record<LedgerKind, string> = {
  fine: 'Strafe',
  fee: 'Beitrag',
  deposit: 'Einzahlung',
  expense: 'Ausgabe',
};

export const fineSourceLabels: Record<FineSource, string> = {
  team: 'Teamintern',
  referee: 'Schiedsgericht',
};

export type Fine = { id: string; label: string; amount_cents: number; source: FineSource; active: boolean };

export type LedgerEntry = {
  id: string;
  kind: LedgerKind;
  amount_cents: number;
  fine_source: FineSource | null;
  booked_on: string;
  note: string | null;
  membership_id: string | null;
  membership: { profile: { display_name: string } | null } | null;
};

export type MemberOption = { id: string; name: string };

const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
export const formatCents = (cents: number) => euro.format(cents / 100);

/** "12,50" oder "12.5" in Cent; null bei ungültiger Eingabe. */
export function parseEuro(text: string): number | null {
  const normalized = text.trim().replace(/\s|€/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  return cents > 0 ? cents : null;
}

export async function loadCashOverview(teamId: string) {
  const [team, cash, balances, entries, fines, members] = await Promise.all([
    supabase.from('teams').select('balances_visible').eq('id', teamId).single(),
    supabase.rpc('team_cash', { p_team: teamId }),
    supabase.from('member_balances').select('membership_id, balance_cents').eq('team_id', teamId),
    supabase
      .from('ledger_entries')
      .select('id, kind, amount_cents, fine_source, booked_on, note, membership_id, membership:memberships(profile:profiles(display_name))')
      .eq('team_id', teamId)
      .order('booked_on', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100),
    supabase.from('fine_catalog').select('id, label, amount_cents, source, active').eq('team_id', teamId).order('label'),
    supabase.from('memberships').select('id, profile:profiles(display_name)').eq('team_id', teamId).order('created_at'),
  ]);
  const firstError = [team, cash, balances, entries, fines, members].find((r) => r.error)?.error;
  if (firstError) throw firstError;

  const memberOptions: MemberOption[] = (
    (members.data as unknown as { id: string; profile: { display_name: string } | null }[]) ?? []
  ).map((m) => ({ id: m.id, name: m.profile?.display_name ?? 'Unbekannt' }));

  return {
    balancesVisible: !!team.data?.balances_visible,
    cashCents: (cash.data as number | null) ?? 0,
    balances: new Map((balances.data ?? []).map((b) => [b.membership_id as string, b.balance_cents as number])),
    entries: (entries.data as unknown as LedgerEntry[]) ?? [],
    fines: (fines.data as Fine[]) ?? [],
    members: memberOptions,
  };
}

export type NewEntry = {
  teamId: string;
  kind: LedgerKind;
  amountCents: number;
  membershipId: string | null;
  fineId?: string | null;
  fineSource?: FineSource | null;
  note?: string;
  createdBy: string;
};

export async function bookEntry(e: NewEntry) {
  const { error } = await supabase.from('ledger_entries').insert({
    team_id: e.teamId,
    kind: e.kind,
    amount_cents: e.amountCents,
    membership_id: e.kind === 'expense' ? null : e.membershipId,
    fine_id: e.kind === 'fine' ? (e.fineId ?? null) : null,
    fine_source: e.kind === 'fine' ? (e.fineSource ?? 'team') : null,
    note: e.note?.trim() || null,
    created_by: e.createdBy,
  });
  if (error) throw error;
}

export async function deleteEntry(id: string) {
  const { error } = await supabase.from('ledger_entries').delete().eq('id', id);
  if (error) throw error;
}

export async function addFine(teamId: string, label: string, amountCents: number, source: FineSource) {
  const { error } = await supabase
    .from('fine_catalog')
    .insert({ team_id: teamId, label: label.trim(), amount_cents: amountCents, source });
  if (error) throw error;
}

export async function setFineActive(id: string, active: boolean) {
  const { error } = await supabase.from('fine_catalog').update({ active }).eq('id', id);
  if (error) throw error;
}

export async function setBalancesVisible(teamId: string, visible: boolean) {
  const { error } = await supabase.from('teams').update({ balances_visible: visible }).eq('id', teamId);
  if (error) throw error;
}

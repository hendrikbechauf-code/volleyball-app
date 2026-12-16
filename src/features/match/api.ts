import { supabase } from '@/lib/supabase';

export type StatEvent =
  | 'serve_ace'
  | 'serve_error'
  | 'serve_in'
  | 'reception_good'
  | 'reception_ok'
  | 'reception_error'
  | 'attack_kill'
  | 'attack_error'
  | 'attack_in_play'
  | 'block_point'
  | 'block_touch'
  | 'opponent_error';

/** Ereignisse, die im Zähl-Modus pro Spieler angezeigt werden. */
export const playerStats: { stat: StatEvent; label: string; good: boolean }[] = [
  { stat: 'serve_ace', label: 'Ass', good: true },
  { stat: 'serve_error', label: 'Aufschlagfehler', good: false },
  { stat: 'reception_error', label: 'Annahmefehler', good: false },
  { stat: 'attack_kill', label: 'Angriffspunkt', good: true },
  { stat: 'attack_error', label: 'Angriffsfehler', good: false },
  { stat: 'block_point', label: 'Blockpunkt', good: true },
];

export type MatchSet = { set_number: number; points_for: number; points_against: number };
export type Match = {
  event_id: string;
  opponent: string;
  is_home: boolean;
  sets_won: number | null;
  sets_lost: number | null;
  coach_notes: string | null;
};
export type StatCount = { membership_id: string | null; set_number: number; stat: StatEvent; count: number };
export type Player = { id: string; name: string; jersey: number | null };

/** Spiel zum Termin laden; existiert es noch nicht, wird es (für Trainer/Admin) angelegt. */
export async function loadOrCreateMatch(eventId: string, defaultOpponent: string, canEdit: boolean) {
  const found = await supabase
    .from('matches')
    .select('event_id, opponent, is_home, sets_won, sets_lost, coach_notes')
    .eq('event_id', eventId)
    .maybeSingle();
  if (found.error) throw found.error;
  if (found.data || !canEdit) return found.data as Match | null;

  const created = await supabase
    .from('matches')
    .insert({ event_id: eventId, opponent: defaultOpponent })
    .select('event_id, opponent, is_home, sets_won, sets_lost, coach_notes')
    .single();
  if (created.error) throw created.error;
  return created.data as Match;
}

export async function loadMatchDetails(eventId: string, teamId: string) {
  const [sets, counts, rsvps, members] = await Promise.all([
    supabase.from('match_sets').select('set_number, points_for, points_against').eq('event_id', eventId).order('set_number'),
    supabase.from('stat_counts').select('membership_id, set_number, stat, count').eq('event_id', eventId),
    supabase.from('rsvps').select('membership_id, status').eq('event_id', eventId),
    supabase
      .from('memberships')
      .select('id, jersey_number, profile:profiles(display_name)')
      .eq('team_id', teamId)
      .order('jersey_number', { nullsFirst: false }),
  ]);
  const err = [sets, counts, rsvps, members].find((r) => r.error)?.error;
  if (err) throw err;

  const yes = new Set((rsvps.data ?? []).filter((r) => r.status === 'yes').map((r) => r.membership_id as string));
  const all: Player[] = (
    (members.data as unknown as { id: string; jersey_number: number | null; profile: { display_name: string } | null }[]) ??
    []
  ).map((m) => ({ id: m.id, name: m.profile?.display_name ?? 'Unbekannt', jersey: m.jersey_number }));
  // Spieler mit Zusage zuerst; ohne Zusagen alle Mitglieder
  const players = yes.size ? all.filter((p) => yes.has(p.id)) : all;

  return {
    sets: (sets.data as MatchSet[]) ?? [],
    counts: (counts.data as StatCount[]) ?? [],
    players,
  };
}

export async function saveMatch(match: Match, sets: MatchSet[]) {
  const valid = sets.filter((s) => s.points_for > 0 || s.points_against > 0);
  const won = valid.filter((s) => s.points_for > s.points_against).length;
  const lost = valid.filter((s) => s.points_against > s.points_for).length;

  const upd = await supabase
    .from('matches')
    .update({
      opponent: match.opponent.trim() || 'Gegner',
      is_home: match.is_home,
      coach_notes: match.coach_notes?.trim() || null,
      sets_won: valid.length ? won : null,
      sets_lost: valid.length ? lost : null,
    })
    .eq('event_id', match.event_id);
  if (upd.error) throw upd.error;

  const del = await supabase.from('match_sets').delete().eq('event_id', match.event_id);
  if (del.error) throw del.error;
  if (valid.length) {
    const ins = await supabase
      .from('match_sets')
      .insert(valid.map((s) => ({ event_id: match.event_id, ...s })));
    if (ins.error) throw ins.error;
  }
  return { won, lost };
}

export async function saveCount(eventId: string, c: StatCount) {
  const { error } = await supabase
    .from('stat_counts')
    .upsert({ event_id: eventId, ...c }, { onConflict: 'event_id,set_number,membership_id,stat' });
  if (error) throw error;
}

export function countKey(membershipId: string | null, setNumber: number, stat: StatEvent) {
  return `${membershipId ?? 'team'}|${setNumber}|${stat}`;
}

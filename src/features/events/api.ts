import { supabase } from '@/lib/supabase';

export type EventKind = 'training' | 'league_match' | 'cup_match' | 'tournament' | 'team_event';
export type RsvpStatus = 'yes' | 'no' | 'maybe';

export const eventKindLabels: Record<EventKind, string> = {
  training: 'Training',
  league_match: 'Punktspiel',
  cup_match: 'Pokalspiel',
  tournament: 'Turnier',
  team_event: 'Teamevent',
};

export const rsvpLabels: Record<RsvpStatus, string> = {
  yes: 'Zusage',
  no: 'Absage',
  maybe: 'Vielleicht',
};

export type TeamEvent = {
  id: string;
  kind: EventKind;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  rsvp_deadline: string | null;
  rsvps: {
    membership_id: string;
    status: RsvpStatus;
    reason: string | null;
    membership: { profile: { display_name: string } | null } | null;
  }[];
};

/** Kommende (ab heute früh) oder vergangene Termine eines Teams, mit allen Antworten. */
export async function loadUpcomingEvents(teamId: string, past = false) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  let query = supabase
    .from('events')
    .select(
      'id, kind, title, starts_at, ends_at, location, rsvp_deadline, ' +
        'rsvps(membership_id, status, reason, membership:memberships(profile:profiles(display_name)))',
    )
    .eq('team_id', teamId);
  query = past
    ? query.lt('starts_at', since.toISOString()).order('starts_at', { ascending: false })
    : query.gte('starts_at', since.toISOString()).order('starts_at');
  const { data, error } = await query.limit(50);
  if (error) throw error;
  return (data as unknown as TeamEvent[] | null) ?? [];
}

export async function setRsvp(eventId: string, membershipId: string, status: RsvpStatus, reason?: string) {
  const { error } = await supabase.from('rsvps').upsert(
    {
      event_id: eventId,
      membership_id: membershipId,
      status,
      reason: reason?.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'event_id,membership_id' },
  );
  if (error) throw error;
}

export type NewEvent = {
  teamId: string;
  kind: EventKind;
  title: string;
  startsAt: Date;
  durationMinutes: number;
  location: string;
  /** Anzahl wöchentlicher Wiederholungen inkl. des ersten Termins (1 = einzeln) */
  weeks: number;
  createdBy: string;
};

/** Legt einen Termin oder eine wöchentliche Serie an. */
export async function createEvents(input: NewEvent) {
  const seriesId = input.weeks > 1 ? randomUuid() : null;
  const rows = Array.from({ length: input.weeks }, (_, i) => {
    const start = new Date(input.startsAt);
    start.setDate(start.getDate() + 7 * i);
    const end = new Date(start.getTime() + input.durationMinutes * 60_000);
    return {
      team_id: input.teamId,
      kind: input.kind,
      title: input.title.trim(),
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      location: input.location.trim() || null,
      series_id: seriesId,
      created_by: input.createdBy,
    };
  });
  const { error } = await supabase.from('events').insert(rows);
  if (error) throw error;
}

export async function deleteEvent(eventId: string) {
  const { error } = await supabase.from('events').delete().eq('id', eventId);
  if (error) throw error;
}

function randomUuid() {
  // RFC-4122 v4, reicht als Serien-Kennung
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** "TT.MM.JJJJ" und "HH:MM" in ein Datum (lokale Zeit) umwandeln; null bei Fehler. */
export function parseGermanDateTime(date: string, time: string): Date | null {
  const d = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(date.trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) return null;
  const [day, month, year] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const [hour, minute] = [Number(t[1]), Number(t[2])];
  const result = new Date(year, month - 1, day, hour, minute);
  if (
    result.getFullYear() !== year ||
    result.getMonth() !== month - 1 ||
    result.getDate() !== day ||
    hour > 23 ||
    minute > 59
  ) {
    return null;
  }
  return result;
}

const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
const clock = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });

export function formatEventTime(e: Pick<TeamEvent, 'starts_at' | 'ends_at'>) {
  const start = new Date(e.starts_at);
  const end = e.ends_at ? new Date(e.ends_at) : null;
  return `${weekday.format(start)} · ${clock.format(start)}${end ? `–${clock.format(end)}` : ''} Uhr`;
}

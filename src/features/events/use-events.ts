import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import { loadUpcomingEvents, type TeamEvent } from './api';

/** Kommende Termine und Teamgröße laden; reload() nach Änderungen aufrufen. */
export function useUpcomingEvents(teamId: string | undefined, past = false) {
  const [events, setEvents] = useState<TeamEvent[]>([]);
  const [teamSize, setTeamSize] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!teamId) return;
    try {
      const [list, size] = await Promise.all([
        loadUpcomingEvents(teamId, past),
        supabase
          .from('memberships')
          .select('id', { count: 'exact', head: true })
          .eq('team_id', teamId)
          .neq('status', 'paused'),
      ]);
      setEvents(list);
      setTeamSize(size.count ?? 0);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [teamId, past]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { events, teamSize, loading, error, reload };
}

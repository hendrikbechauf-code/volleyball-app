import type { Session } from '@supabase/supabase-js';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

export type TeamRole = 'admin' | 'trainer' | 'treasurer' | 'player' | 'guest';

export type Membership = {
  id: string;
  team_id: string;
  roles: TeamRole[];
  team: { id: string; name: string; club: { id: string; name: string } | null } | null;
};

type SessionState = {
  /** true, solange Anmeldung und Teams geladen werden */
  loading: boolean;
  session: Session | null;
  memberships: Membership[];
  /** Das Team, mit dem gerade gearbeitet wird (vorerst das erste) */
  current: Membership | null;
  reloadMemberships: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [membershipsReady, setMembershipsReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  const reloadMemberships = useCallback(async () => {
    if (!userId) {
      setMemberships([]);
      setMembershipsReady(true);
      return;
    }
    const { data, error } = await supabase
      .from('memberships')
      .select('id, team_id, roles, team:teams(id, name, club:clubs(id, name))')
      .eq('user_id', userId)
      .order('created_at');
    if (error) {
      console.warn('Teams konnten nicht geladen werden', error.message);
    }
    setMemberships((data as unknown as Membership[] | null) ?? []);
    setMembershipsReady(true);
  }, [userId]);

  useEffect(() => {
    setMembershipsReady(false);
    reloadMemberships();
  }, [reloadMemberships]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value: SessionState = {
    loading: !authReady || (!!session && !membershipsReady),
    session,
    memberships,
    current: memberships[0] ?? null,
    reloadMemberships,
    signOut,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession muss innerhalb von SessionProvider verwendet werden');
  return ctx;
}

export function hasRole(m: Membership | null, ...roles: TeamRole[]) {
  return !!m && m.roles.some((r) => roles.includes(r));
}

import { useCallback, useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { brand } from '@/config/brand';
import { Spacing } from '@/constants/theme';
import { hasRole, type TeamRole, useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

const roleLabels: Record<TeamRole, string> = {
  admin: 'Admin',
  trainer: 'Trainer',
  treasurer: 'Kasse',
  player: 'Spieler',
  guest: 'Gast',
};

type Member = {
  id: string;
  roles: TeamRole[];
  jersey_number: number | null;
  profile: { display_name: string } | null;
};

export function MembersCard() {
  const { current } = useSession();
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const isAdmin = hasRole(current, 'admin');
  const teamId = current?.team_id;

  const load = useCallback(async () => {
    if (!teamId) return;
    const { data, error } = await supabase
      .from('memberships')
      .select('id, roles, jersey_number, profile:profiles(display_name)')
      .eq('team_id', teamId)
      .order('created_at');
    if (error) setError(error.message);
    setMembers((data as unknown as Member[] | null) ?? []);
  }, [teamId]);

  useEffect(() => {
    load();
  }, [load]);

  async function invite() {
    if (!teamId) return;
    setError(null);
    setInviting(true);
    const { data, error } = await supabase.from('invites').insert({ team_id: teamId }).select('code').single();
    setInviting(false);
    if (error || !data) {
      setError(error?.message ?? 'Einladung konnte nicht erstellt werden.');
      return;
    }
    const teamName = current?.team?.name ?? 'unser Team';
    await Share.share({
      message:
        `Du bist eingeladen zu ${teamName} in der App „${brand.name}“.\n` +
        `Melde dich mit deiner E-Mail an und gib diesen Einladungscode ein: ${data.code}\n` +
        `Der Code gilt 14 Tage.`,
    });
  }

  return (
    <Card title={`Mitglieder (${members.length})`}>
      {members.map((m) => (
        <View key={m.id} style={styles.row}>
          <ThemedText type="small">
            {m.jersey_number != null ? `#${m.jersey_number} ` : ''}
            {m.profile?.display_name ?? 'Unbekannt'}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {m.roles.map((r) => roleLabels[r]).join(', ')}
          </ThemedText>
        </View>
      ))}
      <ErrorText>{error}</ErrorText>
      {isAdmin && <Button title="Mitglied einladen" onPress={invite} busy={inviting} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.one,
    gap: Spacing.two,
  },
});

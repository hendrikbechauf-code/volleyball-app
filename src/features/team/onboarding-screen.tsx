import { useState } from 'react';

import { Button, ErrorText, Field } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { brand } from '@/config/brand';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** Nach dem ersten Login: einem Team per Code beitreten oder ein neues Team anlegen. */
export function OnboardingScreen() {
  const { reloadMemberships, signOut, session } = useSession();
  const [inviteCode, setInviteCode] = useState('');
  const [clubName, setClubName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [busy, setBusy] = useState<'join' | 'create' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setError(null);
    setBusy('join');
    const { error } = await supabase.rpc('accept_invite', { p_code: inviteCode });
    setBusy(null);
    if (error) {
      setError(error.message);
      return;
    }
    await reloadMemberships();
  }

  async function create() {
    setError(null);
    setBusy('create');
    const { error } = await supabase.rpc('create_team', {
      p_club_name: clubName,
      p_team_name: teamName,
      p_brand_key: brand.key,
    });
    setBusy(null);
    if (error) {
      setError(error.message);
      return;
    }
    await reloadMemberships();
  }

  return (
    <Screen title="Willkommen">
      <ThemedText type="small" themeColor="textSecondary">
        Angemeldet als {session?.user.email}
      </ThemedText>
      <Card title="Einem Team beitreten">
        <Field
          label="Einladungscode"
          value={inviteCode}
          onChangeText={setInviteCode}
          autoCapitalize="none"
          placeholder="z. B. 3f9a1c2b7d4e"
        />
        <Button title="Beitreten" onPress={join} busy={busy === 'join'} disabled={!inviteCode.trim()} />
      </Card>
      <Card title="Neues Team anlegen">
        <ThemedText type="small" themeColor="textSecondary">
          Du wirst Admin des Teams und kannst danach andere einladen.
        </ThemedText>
        <Field label="Verein" value={clubName} onChangeText={setClubName} placeholder="z. B. TuS Esingen" />
        <Field label="Team" value={teamName} onChangeText={setTeamName} placeholder="z. B. 1. Herren" />
        <Button
          title="Team anlegen"
          onPress={create}
          busy={busy === 'create'}
          disabled={!clubName.trim() || !teamName.trim()}
        />
      </Card>
      <ErrorText>{error}</ErrorText>
      <Button title="Abmelden" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

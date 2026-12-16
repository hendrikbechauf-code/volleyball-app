import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import {
  deleteEntry,
  fineSourceLabels,
  formatCents,
  ledgerKindLabels,
  loadCashOverview,
  setBalancesVisible,
} from '@/features/cash/api';
import { BookingForm } from '@/features/cash/booking-form';
import { FineCatalog } from '@/features/cash/fine-catalog';
import { hasRole, useSession } from '@/lib/session';

type Overview = Awaited<ReturnType<typeof loadCashOverview>>;

export default function KasseScreen() {
  const { current, session } = useSession();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const teamId = current?.team_id;
  const isAdmin = hasRole(current, 'admin');
  const canBook = hasRole(current, 'admin', 'treasurer');

  const reload = useCallback(async () => {
    if (!teamId) return;
    try {
      setData(await loadCashOverview(teamId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [teamId]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (!current || !session) return null;

  const myBalance = data?.balances.get(current.id) ?? 0;
  const showAll = !!data && (data.balancesVisible || canBook);

  async function toggleVisible(v: boolean) {
    if (!teamId) return;
    try {
      await setBalancesVisible(teamId, v);
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Screen title="Kasse">
      <ErrorText>{error}</ErrorText>
      <Card title="Kassenstand">
        <ThemedText type="subtitle">{formatCents(data?.cashCents ?? 0)}</ThemedText>
      </Card>
      <Card title="Dein Saldo">
        {myBalance > 0
          ? `Du schuldest der Kasse ${formatCents(myBalance)}.`
          : myBalance < 0
            ? `Du hast ${formatCents(-myBalance)} Guthaben.`
            : 'Alles bezahlt.'}
      </Card>

      {showAll && data ? (
        <Card title="Salden">
          {data.members.map((m) => {
            const b = data.balances.get(m.id) ?? 0;
            return (
              <View key={m.id} style={styles.row}>
                <ThemedText type="small">{m.name}</ThemedText>
                <ThemedText type="small" style={b > 0 ? styles.debt : undefined}>
                  {formatCents(b)}
                </ThemedText>
              </View>
            );
          })}
        </Card>
      ) : null}

      {canBook && data ? (
        <BookingForm
          teamId={current.team_id}
          userId={session.user.id}
          members={data.members}
          fines={data.fines}
          onBooked={reload}
        />
      ) : null}

      {data ? (
        <Card title="Letzte Buchungen">
          {data.entries.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Noch keine Buchungen.
            </ThemedText>
          ) : null}
          {data.entries.map((e) => (
            <View key={e.id} style={styles.row}>
              <View style={styles.grow}>
                <ThemedText type="small">
                  {ledgerKindLabels[e.kind]}
                  {e.fine_source ? ` (${fineSourceLabels[e.fine_source]})` : ''}
                  {e.membership?.profile ? ` · ${e.membership.profile.display_name}` : ''}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {new Date(e.booked_on).toLocaleDateString('de-DE')}
                  {e.note ? ` · ${e.note}` : ''}
                </ThemedText>
              </View>
              <ThemedText type="small">{formatCents(e.amount_cents)}</ThemedText>
              {canBook ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Buchung löschen"
                  onPress={() => deleteEntry(e.id).then(reload, (err: Error) => setError(err.message))}>
                  <ThemedText type="small" themeColor="textSecondary">
                    ✕
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}

      {isAdmin && data ? (
        <>
          <Card title="Sichtbarkeit">
            <View style={styles.row}>
              <ThemedText type="small" style={styles.grow}>
                Alle Spieler sehen alle Salden
              </ThemedText>
              <Switch value={data.balancesVisible} onValueChange={toggleVisible} />
            </View>
          </Card>
          <FineCatalog teamId={current.team_id} fines={data.fines} onChanged={reload} />
        </>
      ) : null}

      <Button title="Aktualisieren" variant="secondary" onPress={reload} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, paddingVertical: Spacing.one },
  grow: { flex: 1 },
  debt: { color: '#C62828' },
});

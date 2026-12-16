import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button, Chips, ErrorText, Field } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import {
  countKey,
  loadMatchDetails,
  loadOrCreateMatch,
  playerStats,
  saveCount,
  saveMatch,
  type Match,
  type MatchSet,
  type Player,
  type StatEvent,
} from './api';

type Props = {
  visible: boolean;
  onClose: () => void;
  eventId: string;
  eventTitle: string;
  teamId: string;
  canEdit: boolean;
};

const emptySets = (): MatchSet[] =>
  [1, 2, 3, 4, 5].map((n) => ({ set_number: n, points_for: 0, points_against: 0 }));

export function MatchReport({ visible, onClose, eventId, eventTitle, teamId, canEdit }: Props) {
  const theme = useTheme();
  const [match, setMatch] = useState<Match | null>(null);
  const [sets, setSets] = useState<MatchSet[]>(emptySets());
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentSet, setCurrentSet] = useState(1);
  const [view, setView] = useState<'count' | 'result' | 'summary'>(canEdit ? 'count' : 'summary');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const m = await loadOrCreateMatch(eventId, eventTitle, canEdit);
      setMatch(m);
      if (!m) return;
      const d = await loadMatchDetails(eventId, teamId);
      const merged = emptySets().map((s) => d.sets.find((x) => x.set_number === s.set_number) ?? s);
      setSets(merged);
      setCounts(new Map(d.counts.map((c) => [countKey(c.membership_id, c.set_number, c.stat), c.count])));
      setPlayers(d.players);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [eventId, eventTitle, teamId, canEdit]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  async function bump(membershipId: string | null, stat: StatEvent, delta: 1 | -1) {
    const key = countKey(membershipId, currentSet, stat);
    const next = Math.max((counts.get(key) ?? 0) + delta, 0);
    setCounts((prev) => new Map(prev).set(key, next));
    try {
      await saveCount(eventId, { membership_id: membershipId, set_number: currentSet, stat, count: next });
    } catch (e) {
      setError(`Nicht gespeichert: ${(e as Error).message}`);
    }
  }

  async function saveResult() {
    if (!match) return;
    setSaving(true);
    setError(null);
    try {
      const { won, lost } = await saveMatch(match, sets);
      setMatch({ ...match, sets_won: won, sets_lost: lost });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const totals = useMemo(() => {
    const byPlayer = new Map<string, Record<StatEvent, number>>();
    counts.forEach((value, key) => {
      const [who, , stat] = key.split('|');
      const row = byPlayer.get(who) ?? ({} as Record<StatEvent, number>);
      row[stat as StatEvent] = (row[stat as StatEvent] ?? 0) + value;
      byPlayer.set(who, row);
    });
    return byPlayer;
  }, [counts]);

  const views = [
    ...(canEdit ? [{ value: 'count' as const, label: 'Zählen' }] : []),
    { value: 'result' as const, label: 'Ergebnis' },
    { value: 'summary' as const, label: 'Auswertung' },
  ];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <Screen title={match ? `vs. ${match.opponent}` : 'Spielbericht'}>
        <Button title="Schließen" variant="secondary" onPress={onClose} />
        <ErrorText>{error}</ErrorText>
        {!match ? (
          <ThemedText type="small" themeColor="textSecondary">
            Für dieses Spiel gibt es noch keinen Spielbericht.
          </ThemedText>
        ) : (
          <>
            {match.sets_won != null ? (
              <ThemedText type="default">
                Ergebnis: {match.sets_won}:{match.sets_lost}
              </ThemedText>
            ) : null}
            <Chips options={views} value={view} onChange={setView} />

            {view === 'count' ? (
              <>
                <Chips
                  options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `Satz ${n}` }))}
                  value={String(currentSet)}
                  onChange={(v) => setCurrentSet(Number(v))}
                />
                {players.map((p) => (
                  <Card key={p.id} title={`${p.jersey != null ? `#${p.jersey} ` : ''}${p.name}`}>
                    <View style={styles.grid}>
                      {playerStats.map((s) => {
                        const n = counts.get(countKey(p.id, currentSet, s.stat)) ?? 0;
                        return (
                          <Pressable
                            key={s.stat}
                            onPress={() => bump(p.id, s.stat, 1)}
                            onLongPress={() => bump(p.id, s.stat, -1)}
                            accessibilityRole="button"
                            accessibilityLabel={`${s.label} für ${p.name}, aktuell ${n}`}
                            accessibilityHint="Tippen zählt hoch, lange drücken zählt runter"
                            style={({ pressed }) => [
                              styles.counter,
                              { borderColor: s.good ? '#2E7D32' : '#C62828', backgroundColor: theme.background },
                              pressed && styles.dim,
                            ]}>
                            <ThemedText type="smallBold">{n}</ThemedText>
                            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                              {s.label}
                            </ThemedText>
                          </Pressable>
                        );
                      })}
                    </View>
                  </Card>
                ))}
                <Card title="Team">
                  <Pressable
                    onPress={() => bump(null, 'opponent_error', 1)}
                    onLongPress={() => bump(null, 'opponent_error', -1)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.counter, { borderColor: '#2E7D32' }, pressed && styles.dim]}>
                    <ThemedText type="smallBold">
                      {counts.get(countKey(null, currentSet, 'opponent_error')) ?? 0}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      Gegnerfehler
                    </ThemedText>
                  </Pressable>
                </Card>
                <ThemedText type="small" themeColor="textSecondary">
                  Tippen zählt hoch, lange drücken zählt einen zurück.
                </ThemedText>
              </>
            ) : null}

            {view === 'result' ? (
              <Card title="Satzergebnisse">
                {canEdit ? (
                  <>
                    <Field
                      label="Gegner"
                      value={match.opponent}
                      onChangeText={(t) => setMatch({ ...match, opponent: t })}
                    />
                    <View style={styles.row}>
                      <ThemedText type="small" style={styles.grow}>
                        Heimspiel
                      </ThemedText>
                      <Switch value={match.is_home} onValueChange={(v) => setMatch({ ...match, is_home: v })} />
                    </View>
                  </>
                ) : null}
                {sets.map((s, i) => (
                  <View key={s.set_number} style={styles.row}>
                    <ThemedText type="small" style={styles.setLabel}>
                      Satz {s.set_number}
                    </ThemedText>
                    {canEdit ? (
                      <>
                        <Field
                          label=""
                          value={s.points_for ? String(s.points_for) : ''}
                          keyboardType="number-pad"
                          placeholder="Wir"
                          style={styles.points}
                          onChangeText={(t) =>
                            setSets(sets.map((x, j) => (j === i ? { ...x, points_for: Number(t) || 0 } : x)))
                          }
                        />
                        <ThemedText type="small">:</ThemedText>
                        <Field
                          label=""
                          value={s.points_against ? String(s.points_against) : ''}
                          keyboardType="number-pad"
                          placeholder="Gegner"
                          style={styles.points}
                          onChangeText={(t) =>
                            setSets(sets.map((x, j) => (j === i ? { ...x, points_against: Number(t) || 0 } : x)))
                          }
                        />
                      </>
                    ) : (
                      <ThemedText type="small">
                        {s.points_for || s.points_against ? `${s.points_for}:${s.points_against}` : '–'}
                      </ThemedText>
                    )}
                  </View>
                ))}
                {canEdit ? (
                  <>
                    <Field
                      label="Notizen zum Gegner"
                      value={match.coach_notes ?? ''}
                      onChangeText={(t) => setMatch({ ...match, coach_notes: t })}
                      multiline
                    />
                    <Button title="Ergebnis speichern" onPress={saveResult} busy={saving} />
                  </>
                ) : match.coach_notes ? (
                  <ThemedText type="small">{match.coach_notes}</ThemedText>
                ) : null}
              </Card>
            ) : null}

            {view === 'summary' ? (
              <Card title="Auswertung (alle Sätze)">
                {players.map((p) => {
                  const t = totals.get(p.id);
                  if (!t) return null;
                  return (
                    <View key={p.id} style={styles.summary}>
                      <ThemedText type="smallBold">{p.name}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {playerStats
                          .filter((s) => t[s.stat])
                          .map((s) => `${s.label} ${t[s.stat]}`)
                          .join(' · ') || 'Keine Einträge'}
                      </ThemedText>
                    </View>
                  );
                })}
                {totals.get('team')?.opponent_error ? (
                  <ThemedText type="small">Gegnerfehler: {totals.get('team')?.opponent_error}</ThemedText>
                ) : null}
                {totals.size === 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    Noch keine Statistik erfasst.
                  </ThemedText>
                ) : null}
              </Card>
            ) : null}
          </>
        )}
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  counter: {
    width: '31%',
    minHeight: 64,
    borderWidth: 1.5,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.one,
  },
  center: { textAlign: 'center' },
  dim: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  setLabel: { width: 56 },
  points: { width: 72, textAlign: 'center' },
  summary: { paddingVertical: Spacing.one },
});

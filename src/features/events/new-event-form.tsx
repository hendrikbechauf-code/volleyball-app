import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, ErrorText, Field } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { brand } from '@/config/brand';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { createEvents, eventKindLabels, parseGermanDateTime, type EventKind } from './api';

type Props = { teamId: string; userId: string; onCreated: () => void; onCancel: () => void };

const kinds: EventKind[] = ['training', 'league_match', 'cup_match', 'tournament', 'team_event'];

export function NewEventForm({ teamId, userId, onCreated, onCancel }: Props) {
  const theme = useTheme();
  const [kind, setKind] = useState<EventKind>('training');
  const [title, setTitle] = useState('Training');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('19:30');
  const [duration, setDuration] = useState('120');
  const [location, setLocation] = useState('');
  const [weeks, setWeeks] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pickKind(k: EventKind) {
    // Titel mitziehen, solange er noch dem Vorschlag entspricht
    if (title === eventKindLabels[kind] || !title.trim()) setTitle(eventKindLabels[k]);
    setKind(k);
    if (k !== 'training') setWeeks('1');
  }

  async function save() {
    setError(null);
    const start = parseGermanDateTime(date, time);
    if (!start) {
      setError('Bitte Datum als TT.MM.JJJJ und Uhrzeit als HH:MM eingeben.');
      return;
    }
    const minutes = Number(duration);
    const count = Number(weeks);
    if (!Number.isInteger(minutes) || minutes <= 0 || minutes > 24 * 60) {
      setError('Dauer in Minuten angeben (z. B. 120).');
      return;
    }
    if (!Number.isInteger(count) || count < 1 || count > 52) {
      setError('Wiederholungen: 1 bis 52 Wochen.');
      return;
    }
    if (!title.trim()) {
      setError('Bitte einen Titel angeben.');
      return;
    }
    setBusy(true);
    try {
      await createEvents({
        teamId,
        kind,
        title,
        startsAt: start,
        durationMinutes: minutes,
        location,
        weeks: count,
        createdBy: userId,
      });
      onCreated();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Neuer Termin">
      <View style={styles.kinds}>
        {kinds.map((k) => (
          <Pressable
            key={k}
            onPress={() => pickKind(k)}
            accessibilityRole="button"
            accessibilityState={{ selected: kind === k }}
            style={[
              styles.kind,
              { backgroundColor: kind === k ? brand.primaryColor : theme.background },
            ]}>
            <ThemedText type="small" style={kind === k ? styles.activeText : undefined}>
              {eventKindLabels[k]}
            </ThemedText>
          </Pressable>
        ))}
      </View>
      <Field label="Titel" value={title} onChangeText={setTitle} />
      <Field label="Datum" value={date} onChangeText={setDate} placeholder="TT.MM.JJJJ" keyboardType="numbers-and-punctuation" />
      <Field label="Beginn" value={time} onChangeText={setTime} placeholder="HH:MM" keyboardType="numbers-and-punctuation" />
      <Field label="Dauer (Minuten)" value={duration} onChangeText={setDuration} keyboardType="number-pad" />
      <Field label="Ort" value={location} onChangeText={setLocation} placeholder="z. B. Sporthalle" />
      {kind === 'training' ? (
        <Field label="Wöchentlich wiederholen (Anzahl Wochen)" value={weeks} onChangeText={setWeeks} keyboardType="number-pad" />
      ) : null}
      <ErrorText>{error}</ErrorText>
      <Button title={Number(weeks) > 1 ? `${weeks} Termine anlegen` : 'Termin anlegen'} onPress={save} busy={busy} />
      <Button title="Abbrechen" variant="secondary" onPress={onCancel} />
    </Card>
  );
}

const styles = StyleSheet.create({
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  kind: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one + 2, borderRadius: Spacing.three },
  activeText: { color: '#ffffff' },
});

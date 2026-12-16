import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { Button, Chips, ErrorText, Field } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { addFine, fineSourceLabels, formatCents, parseEuro, setFineActive, type Fine, type FineSource } from './api';

type Props = { teamId: string; fines: Fine[]; onChanged: () => void };

/** Strafenkatalog: nur Admins legen Strafen und Beträge an. */
export function FineCatalog({ teamId, fines, onChanged }: Props) {
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<FineSource>('team');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setError(null);
    const cents = parseEuro(amount);
    if (!label.trim() || !cents) {
      setError('Bitte Bezeichnung und Betrag angeben.');
      return;
    }
    setBusy(true);
    try {
      await addFine(teamId, label, cents, source);
      setLabel('');
      setAmount('');
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(f: Fine) {
    try {
      await setFineActive(f.id, !f.active);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Card title="Strafenkatalog">
      {fines.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Noch keine Strafen angelegt.
        </ThemedText>
      ) : null}
      {fines.map((f) => (
        <View key={f.id} style={styles.row}>
          <ThemedText type="small" themeColor={f.active ? 'text' : 'textSecondary'} style={styles.grow}>
            {f.label} · {formatCents(f.amount_cents)} · {fineSourceLabels[f.source]}
          </ThemedText>
          <Switch value={f.active} onValueChange={() => toggle(f)} accessibilityLabel={`${f.label} aktiv`} />
        </View>
      ))}
      <Field label="Neue Strafe" value={label} onChangeText={setLabel} placeholder="z. B. Training nicht abgesagt" />
      <Field label="Betrag (€)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" />
      <Chips
        options={(['team', 'referee'] as FineSource[]).map((s) => ({ value: s, label: fineSourceLabels[s] }))}
        value={source}
        onChange={setSource}
      />
      <ErrorText>{error}</ErrorText>
      <Button title="Strafe hinzufügen" onPress={add} busy={busy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
});

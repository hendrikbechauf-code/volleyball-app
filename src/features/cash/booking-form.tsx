import { useState } from 'react';

import { Button, Chips, ErrorText, Field } from '@/components/form';
import { Card } from '@/components/screen';

import {
  bookEntry,
  fineSourceLabels,
  formatCents,
  ledgerKindLabels,
  parseEuro,
  type Fine,
  type FineSource,
  type LedgerKind,
  type MemberOption,
} from './api';

type Props = {
  teamId: string;
  userId: string;
  members: MemberOption[];
  fines: Fine[];
  onBooked: () => void;
};

const kinds: LedgerKind[] = ['fine', 'fee', 'deposit', 'expense'];

export function BookingForm({ teamId, userId, members, fines, onBooked }: Props) {
  const [kind, setKind] = useState<LedgerKind>('fine');
  const [source, setSource] = useState<FineSource>('team');
  const [fineId, setFineId] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const teamFines = fines.filter((f) => f.active && f.source === source);

  function pickFine(id: string) {
    const fine = fines.find((f) => f.id === id);
    setFineId(id);
    if (fine) setAmount((fine.amount_cents / 100).toFixed(2).replace('.', ','));
  }

  async function save() {
    setError(null);
    const cents = parseEuro(amount);
    if (!cents) {
      setError('Bitte einen Betrag in Euro eingeben, z. B. 3,50.');
      return;
    }
    if (kind !== 'expense' && !memberId) {
      setError('Bitte ein Mitglied auswählen.');
      return;
    }
    setBusy(true);
    try {
      await bookEntry({
        teamId,
        kind,
        amountCents: cents,
        membershipId: memberId,
        fineId: kind === 'fine' ? fineId : null,
        fineSource: kind === 'fine' ? source : null,
        note: note || (kind === 'fine' ? fines.find((f) => f.id === fineId)?.label : undefined),
        createdBy: userId,
      });
      setAmount('');
      setNote('');
      setFineId(null);
      onBooked();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Buchen">
      <Chips
        options={kinds.map((k) => ({ value: k, label: ledgerKindLabels[k] }))}
        value={kind}
        onChange={(k) => {
          setKind(k);
          setFineId(null);
        }}
      />
      {kind === 'fine' ? (
        <>
          <Chips
            options={(['team', 'referee'] as FineSource[]).map((s) => ({ value: s, label: fineSourceLabels[s] }))}
            value={source}
            onChange={(s) => {
              setSource(s);
              setFineId(null);
            }}
          />
          {teamFines.length ? (
            <Chips
              options={teamFines.map((f) => ({ value: f.id, label: `${f.label} (${formatCents(f.amount_cents)})` }))}
              value={fineId}
              onChange={pickFine}
            />
          ) : null}
        </>
      ) : null}
      {kind !== 'expense' ? (
        <Chips options={members.map((m) => ({ value: m.id, label: m.name }))} value={memberId} onChange={setMemberId} />
      ) : null}
      <Field label="Betrag (€)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" />
      <Field label="Notiz" value={note} onChangeText={setNote} placeholder={kind === 'expense' ? 'z. B. Bälle' : 'optional'} />
      <ErrorText>{error}</ErrorText>
      <Button title={`${ledgerKindLabels[kind]} buchen`} onPress={save} busy={busy} />
    </Card>
  );
}

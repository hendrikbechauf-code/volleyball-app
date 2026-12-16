import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorText } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { brand } from '@/config/brand';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MatchReport } from '@/features/match/match-report';

import {
  eventKindLabels,
  formatEventTime,
  rsvpLabels,
  setRsvp,
  type RsvpStatus,
  type TeamEvent,
} from './api';

const statusColors: Record<RsvpStatus, string> = {
  yes: '#2E7D32',
  maybe: '#F9A825',
  no: '#C62828',
};

type Props = {
  event: TeamEvent;
  membershipId: string;
  teamSize: number;
  onChanged: () => void;
  onDelete?: () => void;
  teamId?: string;
  canEdit?: boolean;
};

export function EventCard({ event, membershipId, teamSize, onChanged, onDelete, teamId, canEdit = false }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(false);
  const isMatch = event.kind === 'league_match' || event.kind === 'cup_match' || event.kind === 'tournament';
  const [busy, setBusy] = useState<RsvpStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mine = event.rsvps.find((r) => r.membership_id === membershipId)?.status ?? null;
  const by = (s: RsvpStatus) => event.rsvps.filter((r) => r.status === s);
  const openCount = Math.max(teamSize - event.rsvps.length, 0);
  const deadlinePassed = !!event.rsvp_deadline && new Date(event.rsvp_deadline) < new Date();

  async function answer(status: RsvpStatus) {
    setError(null);
    setBusy(status);
    try {
      await setRsvp(event.id, membershipId, status);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityLabel="Details anzeigen">
        <ThemedText type="small" themeColor="textSecondary">
          {eventKindLabels[event.kind]} · {formatEventTime(event)}
        </ThemedText>
        <ThemedText type="default">{event.title}</ThemedText>
        {event.location ? (
          <ThemedText type="small" themeColor="textSecondary">
            {event.location}
          </ThemedText>
        ) : null}
        <ThemedText type="small" themeColor="textSecondary">
          {by('yes').length} Zusagen · {by('maybe').length} vielleicht · {by('no').length} Absagen · {openCount} offen
        </ThemedText>
      </Pressable>

      <View style={styles.buttons}>
        {(['yes', 'maybe', 'no'] as RsvpStatus[]).map((s) => {
          const active = mine === s;
          return (
            <Pressable
              key={s}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              disabled={busy !== null || deadlinePassed}
              onPress={() => answer(s)}
              style={({ pressed }) => [
                styles.choice,
                { borderColor: statusColors[s], backgroundColor: active ? statusColors[s] : theme.background },
                (pressed || deadlinePassed) && styles.dim,
              ]}>
              <ThemedText type="smallBold" style={active ? styles.activeText : { color: statusColors[s] }}>
                {busy === s ? '…' : rsvpLabels[s]}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      {deadlinePassed ? (
        <ThemedText type="small" themeColor="textSecondary">
          Antwortfrist abgelaufen
        </ThemedText>
      ) : null}
      <ErrorText>{error}</ErrorText>

      {open ? (
        <View style={styles.details}>
          {(['yes', 'maybe', 'no'] as RsvpStatus[]).map((s) =>
            by(s).length ? (
              <View key={s}>
                <ThemedText type="smallBold" style={{ color: statusColors[s] }}>
                  {rsvpLabels[s]} ({by(s).length})
                </ThemedText>
                <ThemedText type="small">
                  {by(s)
                    .map((r) => r.membership?.profile?.display_name ?? 'Unbekannt')
                    .join(', ')}
                </ThemedText>
              </View>
            ) : null,
          )}
          {isMatch && teamId ? (
            <Pressable onPress={() => setReport(true)} accessibilityRole="button">
              <ThemedText type="smallBold" style={{ color: brand.primaryColor }}>
                Spielbericht öffnen
              </ThemedText>
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable onPress={onDelete} accessibilityRole="button">
              <ThemedText type="small" style={{ color: brand.primaryColor }}>
                Termin löschen
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {isMatch && teamId && report ? (
        <MatchReport
          visible={report}
          onClose={() => setReport(false)}
          eventId={event.id}
          eventTitle={event.title}
          teamId={teamId}
          canEdit={canEdit}
        />
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.two },
  buttons: { flexDirection: 'row', gap: Spacing.two },
  choice: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  activeText: { color: '#ffffff' },
  dim: { opacity: 0.6 },
  details: { gap: Spacing.two, paddingTop: Spacing.one },
});

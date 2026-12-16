import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { EventCard } from '@/features/events/event-card';
import { useUpcomingEvents } from '@/features/events/use-events';
import { useSession } from '@/lib/session';

export default function StartScreen() {
  const { current } = useSession();
  const { events, teamSize, reload } = useUpcomingEvents(current?.team_id);
  const next = events[0];
  const unanswered = current
    ? events.filter((e) => !e.rsvps.some((r) => r.membership_id === current.id)).length
    : 0;

  return (
    <Screen title={current?.team?.name ?? 'Start'}>
      <ThemedText type="smallBold">Nächster Termin</ThemedText>
      {next && current ? (
        <EventCard event={next} membershipId={current.id} teamSize={teamSize} onChanged={reload} />
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Noch keine Termine.
        </ThemedText>
      )}
      <Card title="Offene Antworten">
        {unanswered === 0
          ? 'Du hast auf alle kommenden Termine geantwortet.'
          : `Du hast auf ${unanswered} ${unanswered === 1 ? 'Termin' : 'Termine'} noch nicht geantwortet.`}
      </Card>
      <Card title="Dein Kassenstand">Kommt mit der Mannschaftskasse.</Card>
      <Card title="Letztes Spiel">Kommt mit dem Spielbericht.</Card>
    </Screen>
  );
}

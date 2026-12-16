import { useState } from 'react';

import { Button, Chips, ErrorText } from '@/components/form';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { deleteEvent } from '@/features/events/api';
import { EventCard } from '@/features/events/event-card';
import { NewEventForm } from '@/features/events/new-event-form';
import { useUpcomingEvents } from '@/features/events/use-events';
import { hasRole, useSession } from '@/lib/session';

export default function TermineScreen() {
  const { current, session } = useSession();
  const [past, setPast] = useState(false);
  const { events, teamSize, loading, error, reload } = useUpcomingEvents(current?.team_id, past);
  const [creating, setCreating] = useState(false);
  const canEdit = hasRole(current, 'admin', 'trainer');

  if (!current || !session) return null;

  return (
    <Screen title="Termine">
      {canEdit && !creating ? <Button title="Neuer Termin" onPress={() => setCreating(true)} /> : null}
      {creating ? (
        <NewEventForm
          teamId={current.team_id}
          userId={session.user.id}
          onCancel={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            reload();
          }}
        />
      ) : null}
      <Chips
        options={[
          { value: 'next', label: 'Kommende' },
          { value: 'past', label: 'Vergangene' },
        ]}
        value={past ? 'past' : 'next'}
        onChange={(v) => setPast(v === 'past')}
      />
      <ErrorText>{error}</ErrorText>
      {!loading && events.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {past ? 'Keine vergangenen Termine.' : 'Keine kommenden Termine.'}
        </ThemedText>
      ) : null}
      {events.map((e) => (
        <EventCard
          key={e.id}
          event={e}
          membershipId={current.id}
          teamSize={teamSize}
          onChanged={reload}
          teamId={current.team_id}
          canEdit={canEdit}
          onDelete={canEdit ? () => deleteEvent(e.id).then(reload) : undefined}
        />
      ))}
      <Button title="Aktualisieren" variant="secondary" onPress={reload} />
    </Screen>
  );
}

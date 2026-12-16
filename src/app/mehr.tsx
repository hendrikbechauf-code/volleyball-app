import { Button } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { MembersCard } from '@/features/team/members';
import { useSession } from '@/lib/session';

export default function MehrScreen() {
  const { current, session, signOut } = useSession();
  return (
    <Screen title="Mehr">
      <Card title="Team">
        {`${current?.team?.name ?? ''} · ${current?.team?.club?.name ?? ''}`}
      </Card>
      <MembersCard />
      <Card title="Statistik">Saisonwerte pro Spieler und Team.</Card>
      <Card title="Übungen">Übungsbibliothek und Trainingspläne (Version 2).</Card>
      <Card title="Einstellungen">Strafenkatalog, Sichtbarkeit der Salden, Benachrichtigungen.</Card>
      <Card title="Konto">{`Angemeldet als ${session?.user.email ?? ''}`}</Card>
      <Button title="Abmelden" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

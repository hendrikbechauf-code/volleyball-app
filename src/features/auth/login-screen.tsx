import { useState } from 'react';

import { Button, ErrorText, Field } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { brand } from '@/config/brand';
import { supabase } from '@/lib/supabase';

/** Anmeldung ohne Passwort: E-Mail eingeben, 6-stelligen Code aus der Mail eintippen. */
export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setError(null);
    const address = email.trim().toLowerCase();
    if (!address.includes('@')) {
      setError('Bitte eine gültige E-Mail-Adresse eingeben.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) {
      setError(`Code konnte nicht gesendet werden: ${error.message}`);
      return;
    }
    setEmail(address);
    setStep('code');
  }

  async function verify() {
    setError(null);
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) {
      setError('Der Code stimmt nicht oder ist abgelaufen.');
    }
  }

  return (
    <Screen title={brand.name}>
      {step === 'email' ? (
        <Card title="Anmelden">
          <ThemedText type="small" themeColor="textSecondary">
            Wir schicken dir einen Code per E-Mail. Ein Passwort brauchst du nicht.
          </ThemedText>
          <Field
            label="E-Mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="name@beispiel.de"
            onSubmitEditing={sendCode}
          />
          <ErrorText>{error}</ErrorText>
          <Button title="Code senden" onPress={sendCode} busy={busy} />
        </Card>
      ) : (
        <Card title="Code eingeben">
          <ThemedText type="small" themeColor="textSecondary">
            Wir haben einen Code an {email} geschickt.
          </ThemedText>
          <Field
            label="Code"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            placeholder="123456"
            maxLength={8}
            onSubmitEditing={verify}
          />
          <ErrorText>{error}</ErrorText>
          <Button title="Anmelden" onPress={verify} busy={busy} disabled={code.trim().length < 6} />
          <Button title="Andere E-Mail" variant="secondary" onPress={() => setStep('email')} />
        </Card>
      )}
    </Screen>
  );
}

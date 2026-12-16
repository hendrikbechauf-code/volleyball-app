import { useState } from 'react';

import { Button, Chips, ErrorText, Field } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { brand } from '@/config/brand';
import { supabase } from '@/lib/supabase';

type Mode = 'login' | 'register';

/** Anmeldung und Registrierung mit E-Mail und Passwort. */
export function LoginScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setInfo(null);
    const address = email.trim().toLowerCase();
    if (!address.includes('@')) {
      setError('Bitte eine gültige E-Mail-Adresse eingeben.');
      return;
    }
    if (password.length < 8) {
      setError('Das Passwort muss mindestens 8 Zeichen haben.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Bitte deinen Namen eingeben.');
      return;
    }

    setBusy(true);
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: address, password });
      setBusy(false);
      if (error) {
        setError(
          error.message.toLowerCase().includes('not confirmed')
            ? 'Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der Mail.'
            : 'E-Mail oder Passwort stimmt nicht.',
        );
      }
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: address,
      password,
      options: { data: { display_name: name.trim() } },
    });
    setBusy(false);
    if (error) {
      setError(`Registrierung fehlgeschlagen: ${error.message}`);
      return;
    }
    if (!data.session) {
      // E-Mail-Bestätigung ist im Projekt aktiv
      setInfo(
        'Fast geschafft: Wir haben dir eine Mail geschickt. Tippe auf den Link darin und melde dich danach hier an.',
      );
      setMode('login');
    }
  }

  return (
    <Screen title={brand.name}>
      <Chips
        options={[
          { value: 'login', label: 'Anmelden' },
          { value: 'register', label: 'Neu registrieren' },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError(null);
        }}
      />
      <Card title={mode === 'login' ? 'Anmelden' : 'Konto anlegen'}>
        {mode === 'register' ? (
          <Field label="Name" value={name} onChangeText={setName} autoComplete="name" placeholder="Vor- und Nachname" />
        ) : null}
        <Field
          label="E-Mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="name@beispiel.de"
        />
        <Field
          label="Passwort"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          placeholder="mindestens 8 Zeichen"
          onSubmitEditing={submit}
        />
        <ErrorText>{error}</ErrorText>
        {info ? (
          <ThemedText type="small" themeColor="textSecondary">
            {info}
          </ThemedText>
        ) : null}
        <Button title={mode === 'login' ? 'Anmelden' : 'Registrieren'} onPress={submit} busy={busy} />
      </Card>
    </Screen>
  );
}

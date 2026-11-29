import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { signInWithGoogle } from '../../auth/googleSignIn';
import { AppText, Button } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { makeStyles } from '../../theme/makeStyles';
import { useTheme } from '../../theme/ThemeProvider';
import { SCREEN_PADDING } from '../../theme/tokens';
import { AuthField } from './components/AuthField';

type Mode = 'signIn' | 'signUp';

const comingSoon = (title: string) => () => Alert.alert(title, 'Coming soon.');

/** Trims and collapses inner whitespace: "  ana   perez " -> "ana perez". */
function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, ' ');
}

export function AuthScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const [mode, setMode] = useState<Mode>('signIn');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSignIn = mode === 'signIn';
  const nameValid = isSignIn || normalizeName(fullName).length >= 2;
  const busy = loading || googleLoading;
  const canSubmit = nameValid && email.trim().length > 0 && password.length >= 6 && !busy;

  async function handleSubmit() {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);

    const credentials = { email: email.trim(), password };
    // On success the session listener in AuthProvider switches to the tabs.
    // The name is stored in the auth user's metadata (read by lib/user getDisplayName).
    const { error } = isSignIn
      ? await supabase.auth.signInWithPassword(credentials)
      : await supabase.auth.signUp({
          ...credentials,
          options: { data: { full_name: normalizeName(fullName) } },
        });

    if (error) setError(error.message);
    setLoading(false);
  }

  async function handleGoogle() {
    if (busy) return;
    setGoogleLoading(true);
    setError(null);
    // On success the session listener in AuthProvider switches to the tabs.
    const result = await signInWithGoogle();
    if (result.status === 'error') setError(result.message);
    setGoogleLoading(false);
  }

  function toggleMode() {
    setMode(isSignIn ? 'signUp' : 'signIn');
    setError(null);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 24 },
      ]}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.hero}>
        <AppText variant="title">{isSignIn ? 'Welcome to Gastia' : 'Create your account'}</AppText>
        <AppText tone="secondary">
          {isSignIn ? 'Your finances, simple and smart.' : 'Start organizing your expenses in minutes.'}
        </AppText>
      </View>

      <View style={styles.form}>
        {!isSignIn && (
          <AuthField
            label="Full name"
            icon="person-outline"
            placeholder="Your first and last name"
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            value={fullName}
            onChangeText={setFullName}
            onSubmitEditing={() => emailRef.current?.focus()}
          />
        )}
        <AuthField
          ref={emailRef}
          label="Email"
          icon="mail-outline"
          placeholder="you@example.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <AuthField
          ref={passwordRef}
          label="Password"
          icon="lock-closed-outline"
          placeholder={isSignIn ? 'Your password' : 'At least 6 characters'}
          secure
          autoComplete={isSignIn ? 'current-password' : 'new-password'}
          textContentType={isSignIn ? 'password' : 'newPassword'}
          returnKeyType="go"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={handleSubmit}
          labelAction={
            isSignIn ? { text: 'Forgot it?', onPress: comingSoon('Reset password') } : undefined
          }
        />

        {error && (
          <AppText variant="small" tone="danger">
            {error}
          </AppText>
        )}
      </View>

      <Button
        title={isSignIn ? 'Sign in' : 'Create account'}
        size="lg"
        loading={loading}
        disabled={!canSubmit}
        onPress={handleSubmit}
      />

      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <AppText variant="caption" tone="tertiary">
          or
        </AppText>
        <View style={styles.dividerLine} />
      </View>

      <Button
        title="Continue with Google"
        variant="outline"
        size="lg"
        icon="logo-google"
        loading={googleLoading}
        disabled={loading}
        onPress={handleGoogle}
      />

      <View style={styles.footer}>
        <Pressable onPress={toggleMode} disabled={busy} style={styles.switchRow} hitSlop={10}>
          <AppText tone="secondary">{isSignIn ? "Don't have an account?" : 'Already have an account?'}</AppText>
          <AppText variant="bodyStrong">{isSignIn ? 'Sign up' : 'Sign in'}</AppText>
        </Pressable>
        <View style={styles.securityRow}>
          <Ionicons name="lock-closed" size={12} color={colors.textTertiary} />
          <AppText variant="caption" tone="tertiary">
            Secure, encrypted connection
          </AppText>
        </View>
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  content: { flexGrow: 1, paddingHorizontal: SCREEN_PADDING + 4, gap: 36 },
  hero: { gap: 8 },
  form: { gap: 20 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: -20 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: c.border },
  footer: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', gap: 16 },
  switchRow: { flexDirection: 'row', gap: 6 },
  securityRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
}));

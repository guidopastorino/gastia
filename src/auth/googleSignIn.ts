import { isRunningInExpoGo } from 'expo';

import { supabase } from '../lib/supabase';

type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

/**
 * Expo Go does not ship the RNGoogleSignin native module, so importing the library there
 * crashes the app on launch. Load it lazily and only outside Expo Go (development/production builds).
 */
let googleModule: GoogleSigninModule | null = null;
function getGoogleModule(): GoogleSigninModule | null {
  if (isRunningInExpoGo()) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- must stay lazy (see above)
  googleModule ??= require('@react-native-google-signin/google-signin') as GoogleSigninModule;
  return googleModule;
}

const EXPO_GO_MESSAGE = 'Google sign-in is not available in Expo Go. Use a development build.';

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

let configured = false;

function ensureConfigured({ GoogleSignin }: GoogleSigninModule) {
  if (configured) return;
  if (!webClientId) {
    throw new Error('Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env.');
  }
  // webClientId makes Google issue an ID token whose audience is the Web client,
  // which is the client ID Supabase checks first.
  GoogleSignin.configure({ webClientId, iosClientId });
  configured = true;
}

export type GoogleSignInResult = { status: 'success' } | { status: 'cancelled' } | { status: 'error'; message: string };

/**
 * Opens the native Google account picker and exchanges the ID token for a Supabase session.
 * On success the AuthProvider session listener takes over.
 */
export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  const google = getGoogleModule();
  if (!google) return { status: 'error', message: EXPO_GO_MESSAGE };
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = google;

  try {
    ensureConfigured(google);
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return { status: 'cancelled' };

    const { idToken } = response.data;
    if (!idToken) {
      return { status: 'error', message: 'Google did not return an ID token.' };
    }

    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
    if (error) return { status: 'error', message: error.message };

    return { status: 'success' };
  } catch (error) {
    if (isErrorWithCode(error)) {
      switch (error.code) {
        case statusCodes.SIGN_IN_CANCELLED:
          return { status: 'cancelled' };
        case statusCodes.IN_PROGRESS:
          return { status: 'error', message: 'A sign-in is already in progress.' };
        case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
          return { status: 'error', message: 'Google Play Services is not available on this device.' };
      }
    }
    const message = error instanceof Error ? error.message : 'Could not sign in with Google.';
    return { status: 'error', message };
  }
}

/** Clears the cached Google account so the picker shows again on the next sign-in. */
export async function signOutFromGoogle() {
  const google = getGoogleModule();
  if (!webClientId || !google) return;
  try {
    ensureConfigured(google);
    await google.GoogleSignin.signOut();
  } catch {
    // Not signed in with Google: nothing to clear.
  }
}

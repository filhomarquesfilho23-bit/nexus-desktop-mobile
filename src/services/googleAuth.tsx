import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {initializeApp, getApps, getApp} from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/presentations.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
] as const;

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({prompt: 'select_account'});

// In-memory token cache only (never persisted to localStorage or sessionStorage).
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function getCachedAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearCachedAccessToken(): void {
  cachedAccessToken = null;
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{user: User; accessToken: string}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter a credencial de acesso do Google.');
    }
    cachedAccessToken = credential.accessToken;
    return {user: result.user, accessToken: cachedAccessToken};
  } finally {
    isSigningIn = false;
  }
};

export const googleLogout = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

interface GoogleAuthContextValue {
  user: User | null;
  accessToken: string | null;
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
  handleTokenExpired: (message?: string) => void;
}

const GoogleAuthContext = createContext<GoogleAuthContextValue | null>(null);

export const GoogleAuthProviderContext: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const signIn = useCallback(async () => {
    setSigningIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setAccessToken(res.accessToken);
      setNeedsAuth(false);
      return true;
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('popup')
          ? 'O login foi cancelado ou bloqueado pelo navegador. Permita pop-ups e tente novamente.'
          : 'Não foi possível concluir o login com o Google. Tente novamente.';
      setAuthNotice(message);
      return false;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await googleLogout();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setAuthNotice(null);
  }, []);

  const handleTokenExpired = useCallback((message?: string) => {
    clearCachedAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setAuthNotice(
      message ?? 'Sua sessão do Google expirou. Entre novamente para continuar acessando seus arquivos.'
    );
  }, []);

  return (
    <GoogleAuthContext.Provider
      value={{
        user,
        accessToken,
        isCheckingAuth,
        needsAuth,
        isSigningIn: signingIn,
        authNotice,
        signIn,
        signOut,
        handleTokenExpired,
      }}
    >
      {children}
    </GoogleAuthContext.Provider>
  );
};

export function useGoogleAuth(): GoogleAuthContextValue {
  const ctx = useContext(GoogleAuthContext);
  if (!ctx) throw new Error('useGoogleAuth must be used inside GoogleAuthProviderContext');
  return ctx;
}

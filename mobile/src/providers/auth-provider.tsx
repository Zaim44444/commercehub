import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
  } from 'react';
  import { Platform } from 'react-native';
  import * as SecureStore from 'expo-secure-store';
  
  import { apiRequest, ApiError } from '@/lib/api';
  import { customerSession, restoreCustomer, logout } from '@/lib/session';
  
  type User = {
    id: string;
    fullName: string;
    email: string;
    roles: string[];
  };
  
  type StoredSession = {
    accessToken: string;
    expiresAtUtc: string;
  };
  
  type Session = StoredSession & {
    user: User;
  };
  
  type AuthContextValue = {
    session: Session | null;
    loading: boolean;
    error: string;
    signIn: (email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
  };
  
  const STORAGE_KEY = 'commercehub.session';
  
  const AuthContext = createContext<AuthContextValue | null>(null);
  
  async function saveSession(session: StoredSession | null) {
    // Browser sessions stay in memory for this initial implementation.
    if (Platform.OS === 'web') return;
  
    if (session) {
      await SecureStore.setItemAsync(
        STORAGE_KEY,
        JSON.stringify({
          accessToken: session.accessToken,
          expiresAtUtc: session.expiresAtUtc,
        }),
      );
    } else {
      await SecureStore.deleteItemAsync(STORAGE_KEY);
    }
  }
  
  export function AuthProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
  
    const signOut = useCallback(async () => {
      try {
        await logout(setSession, saveSession);
      } catch {
        setError('Signed out, but saved session cleanup failed.');
      }
    }, []);
  
    useEffect(() => {
      let cancelled = false;
  
      async function restoreSession() {
        try {
          if (Platform.OS === 'web') return;
  
          const saved = await SecureStore.getItemAsync(STORAGE_KEY);
          if (!saved) return;
  
          const restored = await restoreCustomer(saved, token => apiRequest<User>('/api/auth/me', {}, token));
  
          if (!cancelled) {
            if (!restored) await signOut();
            else setSession(restored);
          }
        } catch (err) {
          if (!cancelled) {
            if (err instanceof SyntaxError || (err instanceof ApiError && [401, 403].includes(err.status))) {
              await signOut();
              return;
            }
            setError(
              'Could not restore your session. Check your connection and sign in again.',
            );
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      }
  
      void restoreSession();
  
      return () => {
        cancelled = true;
      };
    }, [signOut]);
  
    useEffect(() => {
      if (!session) return;
  
      const remaining = Date.parse(session.expiresAtUtc) - Date.now();
  
      const timeout = setTimeout(() => {
        void signOut();
      }, Math.max(0, remaining));
  
      return () => clearTimeout(timeout);
    }, [session, signOut]);
  
    async function signIn(email: string, password: string) {
      setError('');
  
      const result = await apiRequest<Session>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
  
      if (!customerSession(result, result.user)) throw new Error('Please use an active customer account.');
      await saveSession(result);
      setSession(result);
    }
  
    return (
      <AuthContext.Provider
        value={{ session, loading, error, signIn, signOut }}
      >
        {children}
      </AuthContext.Provider>
    );
  }
  
  export function useAuth() {
    const context = useContext(AuthContext);
  
    if (!context) {
      throw new Error('useAuth must be used inside AuthProvider.');
    }
  
    return context;
  }

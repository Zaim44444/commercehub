import { Alert, Platform } from 'react-native';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/providers/auth-provider';
import { apiRequest, ApiError } from './api';

export type Product = {
  id: number; name: string; description: string | null; priceText: string; stockQuantity: number;
  isActive: boolean; isSuspended: boolean; isArchived: boolean;
  createdAtUtc: string; updatedAtUtc: string | null; imageId: string | null; imageIds?: string[];
};
export type Summary = {
  fullName: string; storeName: string | null; logoId: string | null; sellingEnabled: boolean;
  total: number; active: number; inactive: number; low: number; empty: number;
  days: { date: string; count: number }[]; recent: Product[];
};

export function useSeller<T>(path: string) {
  const { session, signOut } = useAuth();
  const token = session?.accessToken;
  const [result, setResult] = useState<{ path: string; data: T }>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<T>('/api/vendor/' + path, {}, token);
      if (id === sequence.current) setResult({ path, data });
    } catch (e) {
      if (id === sequence.current) {
        if (e instanceof ApiError && e.status === 401) await signOut();
        setResult(undefined);
        setError(e instanceof Error ? e.message : 'Unable to load data.');
      }
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }, [path, token, signOut]);
  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { sequence.current++; };
  }, [refresh]));
  return { data: result?.path === path ? result.data : undefined, refresh, loading, error };
}

type Write = <T>(path: string, body: object, method: string) => Promise<T>;

export function useSave() {
  const { session, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  function confirmSave(question: string, task: (write: Write) => Promise<void>) {
    if (lock.current || !session) return;
    const token = session.accessToken;
    lock.current = true;
    const write: Write = (path, body, method) => apiRequest('/api/vendor/' + path, {
      method, body: body instanceof FormData ? body : JSON.stringify(body),
    }, token);
    function cancel() { lock.current = false; }
    async function run() {
      setBusy(true);
      setMessage('');
      try {
        await task(write);
        setMessage('Saved successfully.');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) await signOut();
        setMessage(e instanceof Error ? e.message : 'Unable to save.');
      } finally {
        lock.current = false;
        setBusy(false);
      }
    }
    if (Platform.OS === 'web') {
      if (window.confirm(question)) void run();
      else cancel();
    } else Alert.alert('Confirm changes', question, [
      { text: 'Cancel', style: 'cancel', onPress: cancel }, { text: 'Confirm', onPress: () => void run() },
    ]);
  }
  function save(path: string, body: object, question: string, done: (value: { id: number }) => void, method = 'PATCH') {
    confirmSave(question, async write => {
      const result = await write<{ id: number }>(path, body, method);
      await done(result);
    });
  }
  return { save, confirmSave, busy, message, setMessage };
}


export type Profile = { fullName: string; email: string; phoneNumber: string | null;
  isActive: boolean; emailConfirmed: boolean; createdAtUtc: string; avatarId: string | null };

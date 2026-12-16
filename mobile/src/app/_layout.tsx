import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActivityIndicator, AppState } from 'react-native';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { ApiError } from '@/lib/api';

// Only anonymous catalog requests belong in this cache.
const catalog = new QueryClient({ defaultOptions: { queries: {
  staleTime: 30000,
  retry: (attempt, error) => attempt < 1 && (!(error instanceof ApiError) || error.status >= 500),
} } });

function RootNavigator() {
  const { session, loading } = useAuth();
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void catalog.invalidateQueries();
    });
    return () => listener.remove();
  }, []);
  if (loading) return <ActivityIndicator style={{ flex: 1 }} color="#116553" />;
  return <Stack screenOptions={{ headerTintColor: '#173E35', headerShadowVisible: false }}>
    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    <Stack.Screen name="account" options={{ title: 'Account details' }} />
    <Stack.Screen name="product/[id]" options={{ title: 'Product details' }} />
    <Stack.Screen name="seller/[id]" options={{ title: 'Storefront' }} />
    <Stack.Protected guard={!session}>
      <Stack.Screen name="login" options={{ title: 'Sign in' }} />
      <Stack.Screen name="signup" options={{ title: 'Register' }} />
    </Stack.Protected>
  </Stack>;
}

export default function RootLayout() {
  return <QueryClientProvider client={catalog}>
    <AuthProvider><RootNavigator /></AuthProvider>
  </QueryClientProvider>;
}

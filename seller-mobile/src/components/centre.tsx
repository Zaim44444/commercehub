import { router } from 'expo-router';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/providers/auth-provider';
import { API_URL } from '@/lib/api';
import type { Product } from '@/lib/seller';

export const green = '#116553';
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { backgroundColor: 'white', borderRadius: 18, padding: 16, gap: 12, borderWidth: 1, borderColor: '#e1e9e6' },
  title: { color: '#183832', fontSize: 26, fontWeight: '800', flexShrink: 1 },
  heading: { color: '#183832', fontSize: 17, fontWeight: '700' },
  label: { color: '#23433a', fontSize: 14, fontWeight: '600' },
  muted: { color: '#586b68', fontSize: 14, lineHeight: 20 },
  field: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#c9d7d2', borderRadius: 12, minHeight: 48, padding: 12, color: '#14382e', fontSize: 16 },
  error: { color: '#ac3029', fontSize: 14 },
});
export function Action({ label, onPress, icon, light, disabled }: {
  label: string; onPress: () => void; icon?: ComponentProps<typeof Ionicons>['name']; light?: boolean; disabled?: boolean;
}) {
  const color = light ? green : '#fff';
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.row, { backgroundColor: light ? '#e3f1ec' : green, paddingHorizontal: 13,
      minHeight: 46, borderRadius: 12, justifyContent: 'center', opacity: disabled || pressed ? 0.55 : 1 }]}>
    {icon && <Ionicons name={icon} color={color} size={19} />}
    <Text style={[s.label, { color, flexShrink: 1 }]}>{label}</Text>
  </Pressable>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={{ gap: 6 }}><Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor="#667873" {...props} style={[s.field, props.style]} /></View>;
}
export function Screen({ title, children, state, back, right }: {
  title: string; children: ReactNode; back?: boolean; right?: ReactNode;
  state?: { loading: boolean; data?: unknown; error: string; refresh: () => void };
}) {
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#f3f7f5' }} edges={back ? undefined : ['top','left','right']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 42 }}
        refreshControl={state && <RefreshControl refreshing={!!state.data && state.loading} onRefresh={state.refresh} />}>
        <View style={s.row}>
          {back && <Pressable accessibilityLabel="Go back" accessibilityRole="button" style={{ paddingVertical: 12, paddingRight: 8 }}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/')}><Ionicons name="arrow-back" size={24} color={green} /></Pressable>}
          <Text style={[s.title, { flex: 1 }]}>{title}</Text>{right}
        </View>
        {state?.error ? <View style={s.card}><Text style={s.error}>{state.error}</Text><Action label="Retry" onPress={state.refresh} /></View>
          : state?.loading && !state.data ? [0,1,2].map(i => <View key={i} accessibilityLabel="Loading" style={[s.card,{ height: 105, backgroundColor: '#e3ece8' }]} />)
          : children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
export function Photo({ id, wide, size }: { id?: string | null; wide?: boolean; size?: number }) {
  const { session } = useAuth();
  const [failed, setFailed] = useState('');
  const [loaded, setLoaded] = useState('');
  const uri = API_URL + '/api/vendor/images/' + id;
  const cacheKey = session && id ? session.imageScope + ':' + uri : '';
  const style = { width: wide ? '100%' as const : size ?? 56, height: wide ? 170 : size ?? 56, borderRadius: 14, backgroundColor: '#e4efec' };
  return <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
    {id && session && cacheKey !== failed ? <>
      <Image key={cacheKey} recyclingKey={cacheKey} cachePolicy="memory-disk" style={style}
        contentFit={wide || size ? 'contain' : 'cover'}
        onLoad={({ cacheType }) => {
          if (__DEV__ && process.env.EXPO_PUBLIC_IMAGE_CACHE_DEBUG === '1') console.debug('Seller image cache', cacheType);
          setLoaded(cacheKey);
        }} onError={() => setFailed(cacheKey)}
        source={{ uri, cacheKey, headers: { Authorization: 'Bearer ' + session.accessToken } }} />
      {loaded !== cacheKey && <ActivityIndicator style={StyleSheet.absoluteFill} color={green} />}
    </> : <Ionicons name="image-outline" size={26} color={green} />}
  </View>;
}
export function ProductRow({ item }: { item: Product }) {
  return <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/product/[id]', params: { id: item.id } })}
    style={[s.row, { paddingVertical: 7 }]}>
    <Photo id={item.imageId} />
    <View style={{ flex: 1 }}>
      <Text style={s.label}>{item.name}</Text>
      <Text style={s.muted}>RM {item.priceText} · {item.stockQuantity} units</Text>
      <Text style={{ color: item.isActive ? green : '#884715' }}>{item.isSuspended ? 'Suspended' : item.isArchived ? 'Archived' : item.isActive ? 'Active' : 'Inactive'}
        {item.stockQuantity === 0 ? ' · Out of stock' : item.stockQuantity <= 5 ? ' · Low stock' : ''}</Text>
    </View><Ionicons name="chevron-forward" color={green} size={18} />
  </Pressable>;
}
export function Future({ title }: { title: string }) {
  return <Action light label={title} onPress={() => router.push({ pathname: '/planned', params: { title } })} />;
}

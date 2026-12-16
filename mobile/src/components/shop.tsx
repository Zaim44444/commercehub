import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { API_URL, ApiError } from '@/lib/api';
import type { Product } from '@/lib/catalog';

export const ink = '#173E35';
export const green = '#116553';
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F7F5' },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16, gap: 14, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: ink, fontWeight: '800', fontSize: 26, letterSpacing: -0.8 },
  heading: { color: ink, fontWeight: '700', fontSize: 18 },
  muted: { color: '#596C66', fontSize: 13, lineHeight: 19 },
  label: { color: green, fontWeight: '700', fontSize: 13 },
  panel: { padding: 18, backgroundColor: 'white', borderRadius: 18, gap: 12 },
  field: { flex: 1, minHeight: 46, paddingHorizontal: 12, backgroundColor: 'white', borderRadius: 12, color: ink },
  card: { width: '48.5%', backgroundColor: 'white', borderRadius: 16, overflow: 'hidden' },
  button: { minHeight: 46, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14,
    backgroundColor: green, borderRadius: 12 },
});

export function Button({ label, action, light }: { label: string; action?: () => void; light?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={!action} onPress={action}
    style={({ pressed }) => [styles.button, light && { backgroundColor: '#DFEEE8' }, { opacity: !action ? 0.62 : pressed ? 0.8 : 1 }]}>
    <Text style={{ color: light ? ink : 'white', fontWeight: '700' }}>{label}</Text>
  </Pressable>;
}

export function Failure({ error, retry }: { error: Error; retry: () => void }) {
  const missing = error instanceof ApiError && error.status === 404;
  return <View style={styles.panel}>
    <Text style={styles.heading}>{missing ? 'No longer available' : 'Could not load the shop'}</Text>
    {!missing && <Text style={styles.muted}>{error.message}</Text>}
    <Button label="Try again" action={retry} />
  </View>;
}

export function Photo({ product, detail }: { product: Product; detail?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const id = product.imageId;
  return <View style={{ aspectRatio: detail ? 1.2 : 1, backgroundColor: '#E5EDE9', justifyContent: 'center', alignItems: 'center' }}>
    {id && failed !== id ? <>
      <Image key={id} recyclingKey={id} source={{ uri: API_URL + '/api/catalog/images/' + id }}
        style={StyleSheet.absoluteFill} contentFit={detail ? 'contain' : 'cover'} cachePolicy="memory-disk"
        accessibilityLabel={product.name} onError={() => setFailed(id)}
        onLoad={({ cacheType }) => {
          if (__DEV__ && process.env.EXPO_PUBLIC_IMAGE_CACHE_DEBUG === '1') console.debug('Catalog image cache', cacheType);
          setLoaded(id);
        }} />
      {loaded !== id && <ActivityIndicator color={green} />}
    </> :
      <Ionicons name="image-outline" size={38} color="#8AA49A" />}
  </View>;
}

export function Availability({ product }: { product: Product }) {
  return <Text style={{ color: product.inStock ? green : '#974519', fontSize: 12, fontWeight: '600' }}>
    {product.inStock ? 'In stock' : 'Out of stock'}
  </Text>;
}

export function Card({ item }: { item: Product }) {
  return <Pressable accessibilityRole="button" style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
    onPress={() => router.push({ pathname: '/product/[id]', params: { id: item.id } })}>
    <Photo product={item} />
    <View style={{ padding: 12, gap: 5 }}>
      <Text numberOfLines={2} style={{ fontSize: 15, lineHeight: 20, fontWeight: '600', color: ink }}>{item.name}</Text>
      <Text style={styles.heading}>RM {item.priceText}</Text>
      <Text style={styles.muted} numberOfLines={1}>{item.storeName || 'Seller store'}</Text>
      <Availability product={item} />
    </View>
  </Pressable>;
}

export function Skeleton() {
  return <View accessibilityLabel="Loading products" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
    {[1, 2, 3, 4].map(key => <View key={key} style={styles.card}>
      <View style={{ aspectRatio: 1, backgroundColor: '#DFE9E4' }} />
      <View style={{ margin: 14, height: 16, backgroundColor: '#EDF2EF', borderRadius: 6 }} />
      <View style={{ margin: 14, marginTop: 0, width: '50%', height: 12, backgroundColor: '#EDF2EF', borderRadius: 6 }} />
    </View>)}
  </View>;
}

import { router, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { Availability, Button, Failure, Photo, Skeleton, styles as s } from '@/components/shop';
import { useProduct } from '@/lib/catalog';

export default function Details() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useProduct(id);
  const item = query.data;
  if (query.error) return <Failure error={query.error} retry={query.refetch} />;
  if (!item) return <Skeleton />;
  return <ScrollView style={s.page} contentContainerStyle={s.content}
    refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); }} />}>
    <View style={[s.panel, { overflow: 'hidden' }]}>
      <Photo product={item} detail />
      <Text style={s.title}>RM {item.priceText}</Text>
      <Text style={s.heading}>{item.name}</Text>
      <Availability product={item} />
      <Text style={s.muted}>{item.description || 'No description provided.'}</Text>
    </View>
    <View style={s.panel}>
      <Text style={s.heading}>{item.storeName || 'Seller store'}</Text>
      <Button light label="Visit store →" action={() => router.push({ pathname: '/seller/[id]', params: { id: item.sellerId } })} />
    </View>
    <View style={s.row}>
      <View style={{ flex: 1 }}><Button label="Add to Cart" light /></View>
      <View style={{ flex: 1 }}><Button label="Buy Now" /></View>
    </View>
    <Text style={s.muted}>Cart and checkout are coming soon.</Text>
  </ScrollView>;
}

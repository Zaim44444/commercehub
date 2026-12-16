import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Filters, type Sort, useProducts, useStore } from '@/lib/catalog';
import { Button, Card, Failure, Skeleton, green, ink, styles as s } from './shop';

const defaults: Filters = { search: '', minPrice: '', maxPrice: '', sort: 'newest' };
const sorts: Record<Sort, string> = { newest: 'Newest', priceAsc: 'Price ↑', priceDesc: 'Price ↓' };

function HomeHeader() {
  return <>
    <View style={s.row}>
      <Ionicons name="bag-handle" size={28} color={green} />
      <Text style={s.title}>Commerce<Text style={{ color: green }}>Hub</Text></Text>
    </View>
    <Pressable accessibilityRole="search" onPress={() => router.navigate('/explore')}
      style={[s.row, { backgroundColor: 'white', borderRadius: 14, padding: 14 }]}>
      <Ionicons name="search" size={20} color={green} /><Text style={s.muted}>Search products</Text>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={() => router.navigate('/explore')}
      style={[s.panel, { backgroundColor: ink, overflow: 'hidden', padding: 22 }]}>
      <View style={{ position: 'absolute', right: -35, bottom: -30, width: 165, height: 165, backgroundColor: '#276552', borderRadius: 90 }} />
      <View style={{ position: 'absolute', right: 18, bottom: 20, transform: [{ rotate: '12deg' }] }}>
        <Ionicons name="storefront-outline" size={76} color="#D4F4BD" />
      </View>
      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 2, color: '#D4F4BD' }}>DISCOVER</Text>
      <Text style={[s.title, { color: 'white', width: '68%' }]}>Shop across stores</Text>
      <Text style={{ fontWeight: '700', color: '#D4F4BD' }}>Explore all  →</Text>
    </Pressable>
    <View style={[s.row, { justifyContent: 'space-between' }]}>
      <Text style={s.heading}>Recently added</Text>
      <Pressable hitSlop={10} onPress={() => router.navigate('/explore')}><Text style={s.label}>View all</Text></Pressable>
    </View>
  </>;
}

export function Storefront({ id }: { id: string }) {
  const store = useStore(id);
  if (store.error) return <Failure error={store.error} retry={store.refetch} />;
  if (!store.data) return <Skeleton />;
  return <Discovery key={id} sellerId={id} name={store.data.storeName || 'Seller store'}
    description={store.data.description} refreshStore={store.refetch} />;
}

type Props = { home?: boolean; sellerId?: string; name?: string; description?: string | null; refreshStore?: () => void };

export function Discovery({ home, sellerId, name, description, refreshStore }: Props) {
  const [input, setInput] = useState(defaults);
  const [filters, setFilters] = useState(defaults);
  const [expanded, setExpanded] = useState(false);
  const { minPrice, maxPrice } = input;
  const invalid = [minPrice, maxPrice].some(v => v && !/^\d{1,16}(\.\d{1,2})?$/.test(v))
    || !!(minPrice && maxPrice && Number(minPrice) > Number(maxPrice));
  useEffect(() => {
    if (invalid) return;
    const timer = setTimeout(() => setFilters({ ...input, search: input.search.trim() }), 350);
    return () => clearTimeout(timer);
  }, [input, invalid]);
  const query = useProducts(filters, sellerId);
  const items = query.data?.pages.flatMap(page => page.items) ?? [];
  const failed = query.error && !query.isFetchNextPageError;
  const refresh = () => { refreshStore?.(); void query.refetch(); };
  const more = () => { if (query.hasNextPage && !query.isFetching) void query.fetchNextPage(); };
  const update = (change: Partial<Filters>) => setInput({ ...input, ...change });
  const clear = () => { setInput(defaults); setFilters(defaults); };
  const header = <View style={{ gap: 14 }}>
    {home ? <HomeHeader /> : <>
      <Text style={s.title}>{name || 'Explore'}</Text>
      {description && <Text style={s.muted}>{description}</Text>}
      <View style={s.row}>
        <TextInput style={s.field} accessibilityLabel="Search products" placeholderTextColor="#647572"
          placeholder={sellerId ? 'Search this store' : 'Search products'} maxLength={150}
          returnKeyType="search" value={input.search} onChangeText={search => update({ search })} />
        <Button label={expanded ? 'Hide prices' : minPrice || maxPrice ? 'Price •' : 'Price'}
          light action={() => setExpanded(!expanded)} />
      </View>
      {expanded && <View style={s.row}>
        {(['minPrice', 'maxPrice'] as const).map(key => <TextInput key={key} style={s.field}
          keyboardType="decimal-pad" value={input[key]} placeholderTextColor="#647572"
          placeholder={key === 'minPrice' ? 'Min RM' : 'Max RM'} accessibilityLabel={key}
          onChangeText={value => update({ [key]: value })} />)}
      </View>}
      {invalid && <Text style={{ color: '#943A17' }}>Enter a valid RM range with up to two decimal places.</Text>}
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {(Object.keys(sorts) as Sort[]).map(sort => <Pressable key={sort} onPress={() => update({ sort })}
          accessibilityRole="button" accessibilityState={{ selected: input.sort === sort }}
          style={{ padding: 10, borderRadius: 20, backgroundColor: input.sort === sort ? green : 'white' }}>
          <Text style={[s.label, input.sort === sort && { color: 'white' }]}>{sorts[sort]}</Text>
        </Pressable>)}
        <Pressable onPress={clear} hitSlop={6}><Text style={s.label}>Clear all</Text></Pressable>
      </View>
      {!invalid && query.data && !failed && <Text style={s.muted}>{query.data.pages[0].totalCount} results</Text>}
    </>}
  </View>;
  return <SafeAreaView edges={sellerId ? ['bottom'] : ['top']} style={s.page}>
    <FlatList data={failed || invalid ? [] : items} renderItem={({ item }) => <Card item={item} />}
      keyExtractor={item => String(item.id)} numColumns={2} columnWrapperStyle={{ justifyContent: 'space-between' }}
      contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      ListHeaderComponent={header} onRefresh={refresh} refreshing={query.isRefetching}
      ListEmptyComponent={invalid ? undefined : failed && query.error ? <Failure error={query.error} retry={refresh} />
        : query.isPending ? <Skeleton /> : <View style={s.panel}>
          <Text style={s.heading}>{home ? 'No products yet' : 'No matching products'}</Text>
          <Text style={s.muted}>{home ? 'Pull down to check for new listings.' : 'Try another search or clear your filters.'}</Text>
        </View>}
      onEndReached={() => { if (!invalid && !query.error) more(); }} onEndReachedThreshold={0.4}
      ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator color={green} /> :
        query.isFetchNextPageError ? <Button label="Retry loading more" action={more} /> : undefined} />
  </SafeAreaView>;
}

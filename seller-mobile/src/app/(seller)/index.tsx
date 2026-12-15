import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Action, Future, Photo, ProductRow, Screen, green, s } from '@/components/centre';
import { useSeller, type Summary } from '@/lib/seller';

export default function Dashboard() {
  const state = useSeller<Summary>('dashboard');
  const d = state.data;
  const peak = Math.max(1, ...d?.days.map(day => day.count) ?? []);
  return <Screen title="Seller Centre" state={state} right={<Future title="Notifications" />}>
    {d && <>
      <View style={[s.card, { backgroundColor: '#123f36', padding: 20 }]}>
        <View style={s.row}><Photo id={d.logoId} />
          <View style={{ flex: 1 }}><Text style={{ color: '#cce7dc' }}>Welcome, {d.fullName}</Text>
            <Text style={[s.heading, { color: 'white' }]}>{d.storeName || 'Set up your store'}</Text></View>
        </View>
        <Text style={{ color: '#fff', fontSize: 36, fontWeight: '800' }}>{d.total} <Text style={{ fontSize: 16 }}>products</Text></Text>
        <Text style={{ color: '#cce7dc' }}>{d.active} active   ·   {d.inactive} inactive   ·   Excludes archives</Text>
        {!d.sellingEnabled && <Text style={{ color: '#ffe1af' }}>Selling restricted by administrator</Text>}
      </View>
      <View style={s.row}>{[['Low stock', d.low], ['Out of stock', d.empty]].map(([title, value]) =>
        <View key={title} style={[s.card, { flex: 1 }]}><Text style={s.muted}>{title}</Text><Text style={s.title}>{value}</Text></View>)}</View>
      <View style={s.wrap}>
        <Action icon="add" label="Add product" disabled={!d.sellingEnabled} onPress={() => router.push('/product-create')} />
        <Action light label="Inventory" onPress={() => router.push('/inventory')} />
        <Action light label="Edit store" onPress={() => router.push('/store')} />
      </View>
      <View style={s.card}><Text style={s.heading}>Products added</Text><Text style={s.muted}>Last 7 days · Malaysia time</Text>
        <View style={[s.row, { alignItems: 'flex-end', gap: 4 }]}>
          {d.days.map(day => <View key={day.date} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            <Text style={s.label}>{day.count}</Text>
            <View style={{ backgroundColor: green, width: '62%', borderRadius: 6, height: 74 * day.count / peak }} />
            <Text style={{ fontSize: 11, color: '#48645a' }}>{day.date.slice(8)}/{day.date.slice(5,7)}</Text>
          </View>)}
        </View>
      </View>
      <View style={s.card}><Text style={s.heading}>Recent products</Text>
        {d.recent.length ? d.recent.map(item => <ProductRow key={item.id} item={item} />) : <Text style={s.muted}>Your catalog is empty.</Text>}
      </View>
    </>}
  </Screen>;
}

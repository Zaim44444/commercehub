import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { type Product, useSave, useSeller } from '@/lib/seller';
import { Action, Field, ProductRow, Screen, s } from './centre';

type Page = { items: Product[]; totalPages: number; totalCount: number; sellingEnabled: boolean };

export default function Catalog({ inventory = false }: { inventory?: boolean }) {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [stock, setStock] = useState('all');
  const [sort, setSort] = useState(inventory ? 'stock' : 'newest');
  const state = useSeller<Page>(`products?pageSize=12&page=${page}&search=${encodeURIComponent(search)}&status=${status}&stock=${stock}&sort=${sort}`);
  const data = state.data;
  function submit() { setSearch(text.trim()); setPage(1); }
  function choices(labels: Record<string,string>, active: string, set: (value: string) => void) {
    return <View style={s.wrap}>{Object.entries(labels).map(([value,label]) =>
      <Action key={value} light={active !== value} label={label} onPress={() => { set(value); setPage(1); }} />)}</View>;
  }
  return <Screen title={inventory ? 'Inventory' : 'Products'} state={state} back={inventory}
    right={<Action disabled={!data?.sellingEnabled} icon="add" label="Add" onPress={() => router.push('/product-create')} />}>
    <View style={s.card}>
      <Field label="Product name" placeholder="Search catalog" value={text} maxLength={100} onChangeText={setText} returnKeyType="search" onSubmitEditing={submit} />
      <Action label="Search" onPress={submit} />
      {choices({ all:'All', active:'Active', inactive:'Inactive', archived:'Archived' }, status, setStatus)}
      {choices({ all:'Any stock', low:'Low (1–5)', empty:'Out', healthy:'6+' }, stock, setStock)}
      <Text style={s.label}>Sort by</Text>
      {choices({ newest:'Newest', name:'Name', price:'Price', stock:'Stock' }, sort, setSort)}
    </View>
    {data && <View style={s.card}>
      <Text style={s.heading}>{data.totalCount} products</Text>
      {!data.sellingEnabled && <Text style={s.error}>Selling is restricted.</Text>}
      {!data.items.length && <Text style={s.muted}>No products match this view.</Text>}
      {data.items.map(item => inventory
        ? <StockRow key={item.id + '-' + item.updatedAtUtc} item={item} refresh={state.refresh} disabled={!data.sellingEnabled} />
        : <ProductRow key={item.id} item={item} />)}
      <View style={s.row}>
        <Action label="Previous" light disabled={page === 1} onPress={() => setPage(page-1)} />
        <Text style={s.label}>{page} / {Math.max(1,data.totalPages)}</Text>
        <Action label="Next" light disabled={page >= data.totalPages} onPress={() => setPage(page+1)} />
      </View>
    </View>}
  </Screen>;
}


function StockRow({ item, refresh, disabled }: { item: Product; refresh: () => void; disabled: boolean }) {
  const [quantity, setQuantity] = useState(String(item.stockQuantity));
  const { busy, save, message, setMessage } = useSave();
  function update() {
    if (!/^\d+$/.test(quantity) || Number(quantity) > 2147483647)
      return setMessage('Use a whole quantity between 0 and 2,147,483,647.');
    save('products/' + item.id + '/stock', { quantity: Number(quantity), previousUpdate: item.updatedAtUtc },
      `Change ${item.name} stock from ${item.stockQuantity} to ${quantity}?`, refresh);
  }
  return <View style={{ gap: 8, borderBottomWidth: 1, borderColor: '#deeae5', paddingBottom: 12 }}>
    <ProductRow item={item} />
    {!disabled && !item.isArchived && !item.isSuspended && <View style={[s.row, { alignItems: 'flex-end' }]}>
      <View style={{ flex: 1 }}><Field label="Stock quantity" keyboardType="number-pad" maxLength={10}
        value={quantity} onChangeText={setQuantity} /></View>
      <Action label="Update" disabled={busy || quantity === String(item.stockQuantity)} onPress={update} />
    </View>}
    {!!message && <Text style={s.muted}>{message}</Text>}
  </View>;
}

import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { type Product, useSave, useSeller } from '@/lib/seller';
import { Action, Field, ProductRow, Screen, green, s } from './centre';

type Page = { items: Product[]; totalPages: number; totalCount: number; sellingEnabled: boolean };

const options: Record<'Status' | 'Stock' | 'Sort', Record<string, string>> = {
  Status: { all: 'All', active: 'Active', inactive: 'Inactive', archived: 'Archived' },
  Stock: { all: 'Any stock', low: 'Low (1–5)', empty: 'Out', healthy: '6+' },
  Sort: { newest: 'Newest', name: 'Name', price: 'Price', stock: 'Stock' },
};
type Filter = keyof typeof options;

const styles = StyleSheet.create({
  search: { ...s.row, backgroundColor: 'white', borderWidth: 1, borderColor: '#c9d7d2', borderRadius: 12, gap: 0 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 44, paddingVertical: 0, paddingHorizontal: 0, color: '#14382e', fontSize: 16 },
  chip: { ...s.row, gap: 5, minHeight: 44, paddingHorizontal: 12, borderRadius: 22,
    backgroundColor: 'white', borderWidth: 1, borderColor: '#dce6e2' },
  selected: { backgroundColor: '#e3f1ec', borderColor: green },
  chipLabel: { ...s.label, fontSize: 13 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(10,32,26,0.4)' },
  dialog: { ...s.card, width: '100%', maxWidth: 360, maxHeight: '90%', padding: 12, gap: 4 },
  option: { ...s.row, justifyContent: 'space-between', minHeight: 46, paddingHorizontal: 12, borderRadius: 10 },
});

export default function Catalog({ inventory = false }: { inventory?: boolean }) {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [stock, setStock] = useState('all');
  const defaultSort = inventory ? 'stock' : 'newest';
  const [sort, setSort] = useState(defaultSort);
  const [menu, setMenu] = useState<Filter | null>(null);
  const state = useSeller<Page>(`products?pageSize=12&page=${page}&search=${encodeURIComponent(search)}&status=${status}&stock=${stock}&sort=${sort}`);
  const data = state.data;
  function submit() { setSearch(text.trim()); setPage(1); }
  const filters = {
    Status: { value: status, set: setStatus, initial: 'all' },
    Stock: { value: stock, set: setStock, initial: 'all' },
    Sort: { value: sort, set: setSort, initial: defaultSort },
  };
  function resetFilters() {
    setStatus('all');
    setStock('all');
    setSort(defaultSort);
    setPage(1);
  }
  return <Screen title={inventory ? 'Inventory' : 'Products'} state={state} back={inventory}
    right={<Action disabled={!data?.sellingEnabled} icon="add" label="Add" onPress={() => router.push('/product-create')} />}>
    <View style={{ gap: 8 }}>
      <View style={styles.search}>
        <Pressable accessibilityRole="button" accessibilityLabel="Search" style={styles.icon}
          onPress={() => { Keyboard.dismiss(); submit(); }}>
          <Ionicons name="search" size={21} color={green} />
        </Pressable>
        <TextInput accessibilityLabel="Search catalog" placeholder="Search catalog" placeholderTextColor="#667873"
          style={styles.input} value={text} maxLength={100} onChangeText={setText}
          returnKeyType="search" onSubmitEditing={submit} />
        {!!text && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" style={styles.icon}
          onPress={() => { setText(''); setSearch(''); setPage(1); }}>
          <Ionicons name="close-circle" size={20} color="#586b68" />
        </Pressable>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 8 }}>
        {(['Status', 'Stock', 'Sort'] as const).map(key => {
          const { value, initial } = filters[key];
          const label = options[key][value];
          return <Pressable key={key} accessibilityRole="button" accessibilityLabel={key + ': ' + label}
            accessibilityState={{ expanded: menu === key }}
            onPress={() => { Keyboard.dismiss(); setMenu(key); }}
            style={({ pressed }) => [styles.chip, value !== initial && styles.selected, pressed && { opacity: 0.7 }]}>
            <Text style={styles.chipLabel}>{key} · {label}</Text>
            <Ionicons name="chevron-down" size={14} color={green} />
          </Pressable>;
        })}
        <Pressable accessibilityRole="button" onPress={resetFilters} style={styles.chip}>
          <Ionicons name="refresh" size={16} color={green} />
          <Text style={[styles.chipLabel, { color: green }]}>Reset filters</Text>
        </Pressable>
      </ScrollView>
      {menu && <Modal transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <View style={styles.overlay}>
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={() => setMenu(null)} />
          <View style={styles.dialog} accessibilityViewIsModal>
            <View style={[s.row, { paddingLeft: 12, justifyContent: 'space-between' }]}>
              <Text accessibilityRole="header" style={s.heading}>{menu}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close options" style={styles.icon} onPress={() => setMenu(null)}>
                <Ionicons name="close" size={22} color={green} />
              </Pressable>
            </View>
            <ScrollView>
              {Object.entries(options[menu]).map(([value, label]) => {
                const selected = filters[menu].value === value;
                return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
                  style={[styles.option, selected && { backgroundColor: '#e3f1ec' }]}
                  onPress={() => { filters[menu].set(value); setPage(1); setMenu(null); }}>
                  <Text style={s.label}>{label}</Text>
                  {selected && <Ionicons name="checkmark" size={20} color={green} />}
                </Pressable>;
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>}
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

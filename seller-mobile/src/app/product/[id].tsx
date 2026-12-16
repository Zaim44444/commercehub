import { Carousel } from '@/components/gallery';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Action, Screen, s } from '@/components/centre';
import { ProductForm } from '@/components/product-form';
import { useSeller, useSave, type Product } from '@/lib/seller';

export default function Details() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useSeller<Product>('products/' + (/^\d+$/.test(id) ? id : '0'));
  const [editing, setEditing] = useState(false);
  const { save, busy, message, setMessage } = useSave();
  const p = state.data;
  function change(operation: string, value: boolean, question: string) {
    if (p) save('products/' + p.id + '/' + operation, { value, previousUpdate: p.updatedAtUtc }, question, state.refresh);
  }
  return <Screen title="Product details" back state={state}>
    {p && (editing && !p.isArchived && !p.isSuspended ?
      <ProductForm key={p.updatedAtUtc} item={p} cancel={() => setEditing(false)}
        done={() => { setEditing(false); setMessage('Product details saved.'); void state.refresh(); }} /> : <>
      <Carousel ids={p.imageIds ?? []} />
      <View style={s.card}>
        <Text style={s.title}>{p.name}</Text>
        <Text style={s.heading}>RM {p.priceText} · {p.stockQuantity} units</Text>
        <Text style={s.muted}>{p.description || 'No description'}</Text>
        <Text style={s.label}>{p.isSuspended ? 'Suspended by administrator' : p.isArchived ? 'Archived' : p.isActive ? 'Active' : 'Inactive'}</Text>
        <Text style={s.muted}>Created {p.createdAtUtc.slice(0,10)} UTC{p.updatedAtUtc && ' · Updated ' + p.updatedAtUtc.slice(0,10) + ' UTC'}</Text>
        {!p.isSuspended && <>
          {!p.isArchived && <>
            <Action label="Edit product" disabled={busy} onPress={() => setEditing(true)} />
            <Action light disabled={busy} label={p.isActive ? 'Deactivate' : 'Activate'}
              onPress={() => change('status', !p.isActive, p.isActive ? 'Deactivate this listing?' : 'Activate this listing?')} />
          </>}
          <Action light disabled={busy} label={p.isArchived ? 'Restore' : 'Archive'}
            onPress={() => change('archive', !p.isArchived, p.isArchived ? 'Restore as inactive?' : 'Archive and deactivate this listing?')} />
        </>}
        {!!message && <Text style={s.muted}>{message}</Text>}
      </View>
    </>)}
  </Screen>;
}

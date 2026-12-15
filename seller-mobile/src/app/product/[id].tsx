import { ImageEditor } from '@/components/image-editor';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Action, Photo, Screen, s } from '@/components/centre';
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
    {p && <>
      {p.isArchived || p.isSuspended ? <Photo id={p.imageId} wide /> :
        <ImageEditor slot="product" id={p.imageId} productId={p.id} refresh={state.refresh} />}
      <View style={s.card}>
        <Text style={s.title}>{p.name}</Text>
        <Text style={s.heading}>RM {p.priceText} · {p.stockQuantity} units</Text>
        <Text style={s.muted}>{p.description || 'No description'}</Text>
        <Text style={s.label}>{p.isSuspended ? 'Suspended by administrator' : p.isArchived ? 'Archived' : p.isActive ? 'Active' : 'Inactive'}</Text>
        <Text style={s.muted}>Created {p.createdAtUtc.slice(0,10)} UTC{p.updatedAtUtc && ' · Updated ' + p.updatedAtUtc.slice(0,10) + ' UTC'}</Text>
        {!p.isSuspended && <>
          {!p.isArchived && <>
            <Action label={editing ? 'Close editor' : 'Edit price, stock and details'} onPress={() => setEditing(!editing)} />
            <Action light disabled={busy} label={p.isActive ? 'Deactivate' : 'Activate'}
              onPress={() => change('status', !p.isActive, p.isActive ? 'Deactivate this listing?' : 'Activate this listing?')} />
          </>}
          <Action light disabled={busy} label={p.isArchived ? 'Restore' : 'Archive'}
            onPress={() => change('archive', !p.isArchived, p.isArchived ? 'Restore as inactive?' : 'Archive and deactivate this listing?')} />
        </>}
        {!!message && <Text style={s.muted}>{message}</Text>}
      </View>
      {editing && !p.isArchived && !p.isSuspended && <ProductForm key={p.updatedAtUtc} item={p}
        done={() => { setEditing(false); setMessage('Product updated.'); void state.refresh(); }} />}
    </>}
  </Screen>;
}

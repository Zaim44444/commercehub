import { useState } from 'react';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { type Product, useSave } from '@/lib/seller';
import { Action, Field, s } from './centre';
import { GalleryEditor, useGallery } from './gallery';

type SavedProduct = Pick<Product, 'id' | 'updatedAtUtc'>;

export function ProductForm({ item, done, cancel }: { item?: Product; done?: () => void; cancel?: () => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item?.priceText ?? '');
  const [quantity, setQuantity] = useState(String(item?.stockQuantity ?? 0));
  const { confirmSave, busy, message, setMessage } = useSave();
  const gallery = useGallery(item?.imageIds ?? []);
  const [saved, setSaved] = useState<SavedProduct | null>(null);
  const disabled = busy || gallery.processing;

  function finish(id: number) {
    if (item) done?.();
    else router.replace({ pathname: '/product/[id]', params: { id } });
  }

  function submit() {
    if (!name.trim()) return setMessage('Enter a product name.');
    if (!/^\d{1,16}(\.\d{1,2})?$/.test(price) || Number(price) <= 0)
      return setMessage('Enter a positive RM price with up to two decimal places.');
    if (!/^\d+$/.test(quantity) || Number(quantity) > 2147483647)
      return setMessage('Enter a whole stock quantity from 0 to 2,147,483,647.');
    const product = { name: name.trim(), description: description.trim() || null, price, stockQuantity: Number(quantity) };
    const question = saved ? 'Retry the image change for this saved product?' :
      `Save ${product.name} at RM ${price} with ${quantity} units?` + (gallery.changed ? ' This will update the product gallery.' : '');
    confirmSave(question, async write => {
      const result = saved ?? (item
        ? await write<SavedProduct>('products/' + item.id, { product, previousUpdate: item.updatedAtUtc }, 'PATCH')
        : await write<SavedProduct>('products', product, 'POST'));
      if (gallery.changed) {
        setSaved(result);
        const form = await gallery.prepare(result.updatedAtUtc);
        await write('products/' + result.id + '/images', form, 'PUT');
      }
      finish(result.id);
    });
  }

  return <View style={s.card}>
    <GalleryEditor gallery={gallery} disabled={disabled} busy={busy} />
    <Field editable={!busy && !saved} label="Product name" maxLength={150} value={name} onChangeText={setName} />
    <Field editable={!busy && !saved} label="Description" multiline maxLength={2000} style={{ minHeight: 90 }} value={description} onChangeText={setDescription} />
    <Field editable={!busy && !saved} label="Price (RM)" keyboardType="decimal-pad" value={price} onChangeText={setPrice} />
    <Field editable={!busy && !saved} label="Stock quantity" keyboardType="number-pad" value={quantity} onChangeText={setQuantity} />
    {saved && !busy && <Text accessibilityRole="alert" style={s.error}>
      Product #{saved.id} {item ? 'updated' : 'created'}, but gallery save failed. Retry or open the saved product.
    </Text>}
    {!!message && <Text accessibilityRole="alert" style={s.muted}>{message}</Text>}
    <Action label={busy ? (saved ? 'Saving image…' : 'Saving…') : saved ? 'Retry gallery' : 'Save product'}
      disabled={disabled} onPress={submit} />
    {saved ? <Action light label="Open saved product" disabled={disabled} onPress={() => finish(saved.id)} /> :
      cancel && <Action light label="Close editor" disabled={disabled} onPress={cancel} />}
  </View>;
}

import { useState } from 'react';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { type Product, useSave } from '@/lib/seller';
import { Action, Field, s } from './centre';

export function ProductForm({ item, done }: { item?: Product; done?: () => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item?.priceText ?? '');
  const [quantity, setQuantity] = useState(String(item?.stockQuantity ?? 0));
  const { save, busy, message, setMessage } = useSave();

  function submit() {
    if (!name.trim()) return setMessage('Enter a product name.');
    if (!/^\d{1,16}(\.\d{1,2})?$/.test(price) || Number(price) <= 0)
      return setMessage('Enter a positive RM price with up to two decimal places.');
    if (!/^\d+$/.test(quantity) || Number(quantity) > 2147483647)
      return setMessage('Enter a whole stock quantity from 0 to 2,147,483,647.');
    const product = { name: name.trim(), description: description.trim() || null, price, stockQuantity: Number(quantity) };
    const question = `Save ${product.name} at RM ${price} with ${quantity} units?`;
    if (item) save('products/' + item.id, { product, previousUpdate: item.updatedAtUtc }, question, () => done?.());
    else save('products', product, question, result => router.replace({ pathname: '/product/[id]', params: { id: result.id } }), 'POST');
  }

  return <View style={s.card}>
    <Field label="Product name" maxLength={150} value={name} onChangeText={setName} />
    <Field label="Description" multiline maxLength={2000} style={{ minHeight: 90 }} value={description} onChangeText={setDescription} />
    <Field label="Price (RM)" keyboardType="decimal-pad" value={price} onChangeText={setPrice} />
    <Field label="Stock quantity" keyboardType="number-pad" value={quantity} onChangeText={setQuantity} />
    {!!message && <Text accessibilityRole="alert" style={s.muted}>{message}</Text>}
    <Action label={busy ? 'Saving…' : 'Save product'} disabled={busy} onPress={submit} />
  </View>;
}

import { useState } from 'react';
import { Text, View } from 'react-native';
import { Screen, Action, Field, Photo, s } from '@/components/centre';
import { ImageEditor } from '@/components/image-editor';
import { useSeller, useSave } from '@/lib/seller';

type Store = { storeName: string | null; description: string | null; businessEmail: string | null;
  businessPhone: string | null; logoId: string | null; bannerId: string | null; sellingEnabled: boolean };

function Business({ store, refresh }: { store: Store; refresh: () => void }) {
  const [name, setName] = useState(store.storeName ?? '');
  const [description, setDescription] = useState(store.description ?? '');
  const [email, setEmail] = useState(store.businessEmail ?? '');
  const [phone, setPhone] = useState(store.businessPhone ?? '');
  const { busy, message, save } = useSave();
  return <View style={s.card}>
    <Text style={s.label}>{store.sellingEnabled ? 'Selling enabled' : 'Selling restricted by administrator'}</Text>
    <Field label="Store name" value={name} editable={store.sellingEnabled} onChangeText={setName} maxLength={150} />
    <Field label="Description" value={description} editable={store.sellingEnabled} onChangeText={setDescription} multiline maxLength={2000} />
    <Field label="Business email" value={email} editable={store.sellingEnabled} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" maxLength={256} />
    <Field label="Business phone" value={phone} editable={store.sellingEnabled} onChangeText={setPhone} keyboardType="phone-pad" maxLength={32} />
    <Action label="Save store" disabled={busy || !name.trim() || !store.sellingEnabled}
      onPress={() => save('store', { storeName: name.trim(), description: description.trim() || null,
        businessEmail: email.trim() || null, businessPhone: phone.trim() || null }, 'Update your store information?', refresh)} />
    {!!message && <Text style={s.muted}>{message}</Text>}
  </View>;
}

export default function StoreScreen() {
  const state = useSeller<Store>('store');
  const store = state.data;
  return <Screen title="Store management" back state={state}>
    {store && <>
      <Business key={JSON.stringify(store)} store={store} refresh={state.refresh} />
      {store.sellingEnabled ? <>
        <ImageEditor slot="logo" id={store.logoId} refresh={state.refresh} />
        <ImageEditor slot="banner" id={store.bannerId} refresh={state.refresh} />
      </> : <><Photo id={store.logoId} /><Photo id={store.bannerId} wide /></>}
    </>}
  </Screen>;
}

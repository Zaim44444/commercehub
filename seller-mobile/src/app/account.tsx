import { useState } from 'react';
import { Text, View } from 'react-native';
import { Screen, Action, Field, s } from '@/components/centre';
import { ImageEditor } from '@/components/image-editor';
import { useSeller, useSave, type Profile } from '@/lib/seller';
import { useAuth } from '@/providers/auth-provider';

function Contact({ profile, refresh }: { profile: Profile; refresh: () => void }) {
  const [name, setName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phoneNumber ?? '');
  const { save, busy, message } = useSave();
  return <View style={s.card}>
    <Text style={s.heading}>Personal information</Text>
    <Text style={s.muted}>{profile.email}</Text>
    <Field label="Full name" value={name} onChangeText={setName} maxLength={150} />
    <Field label="Phone" value={phone} onChangeText={setPhone} maxLength={32} keyboardType="phone-pad" />
    <Action label="Save profile" disabled={!name.trim() || busy} onPress={() =>
      save('profile', { fullName: name.trim(), phoneNumber: phone.trim() || null }, 'Save your contact details?', refresh)} />
    {!!message && <Text style={s.muted}>{message}</Text>}
  </View>;
}

export default function Account() {
  const state = useSeller<Profile>('profile');
  const { signOut } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const { save, busy, message } = useSave();
  return <Screen title="Account settings" state={state} back>
    {state.data && <>
      <Contact key={JSON.stringify(state.data)} profile={state.data} refresh={state.refresh} />
      <ImageEditor slot="avatar" id={state.data.avatarId} refresh={state.refresh} />
    </>}
    <View style={s.card}>
      <Text style={s.heading}>Change password</Text>
      <Text style={s.muted}>Use at least 10 characters with uppercase, lowercase, a digit and a symbol.</Text>
      <Field label="Current password" secureTextEntry autoCapitalize="none" value={current} onChangeText={setCurrent} />
      <Field label="New password" secureTextEntry autoCapitalize="none" value={next} onChangeText={setNext} />
      <Field label="Confirm password" secureTextEntry autoCapitalize="none" value={repeat} onChangeText={setRepeat} />
      {!!repeat && next !== repeat && <Text style={s.error}>Passwords must match.</Text>}
      <Action label="Change password" disabled={!current || !next || repeat !== next || busy}
        onPress={() => save('password', { currentPassword: current, newPassword: next },
          'Change password and sign out on every device?', signOut, 'POST')} />
      {!!message && <Text style={s.muted}>{message}</Text>}
    </View>
  </Screen>;
}

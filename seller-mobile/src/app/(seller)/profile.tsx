import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Screen, Action, Future, Photo, s } from '@/components/centre';
import { useSeller, type Profile } from '@/lib/seller';
import { useAuth } from '@/providers/auth-provider';

export default function ProfileScreen() {
  const state = useSeller<Profile>('profile');
  const { signOut } = useAuth();
  const p = state.data;
  return <Screen title="Profile" state={state} right={<Action light label="Sign out" onPress={signOut} />}>
    {p && <View style={s.card}>
      <Photo id={p.avatarId} />
      <Text style={s.heading}>{p.fullName}</Text>
      <Text style={s.muted}>{p.email} · {p.emailConfirmed ? 'Verified' : 'Unverified'}</Text>
      <Text style={s.muted}>{p.phoneNumber || 'No phone number'}</Text>
      <Text style={s.label}>{p.isActive ? 'Active' : 'Inactive'} · Joined {p.createdAtUtc.slice(0,10)} UTC</Text>
      <Action label="Account settings" icon="person-outline" onPress={() => router.push('/account')} />
      <Action label="Store management" icon="storefront-outline" onPress={() => router.push('/store')} />
      <Action label="Inventory" light onPress={() => router.push('/inventory')} />
    </View>}
    <View style={s.card}><Text style={s.heading}>Seller tools</Text>
      {['Notifications','Seller payouts','Promotions','Customer reviews','Shipping management','Help and support'].map(title => <Future title={title} key={title} />)}
    </View>
  </Screen>;
}

import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';
import { styles as s } from '@/components/shop';
import { useAuth } from '@/providers/auth-provider';

export default function Account() {
  const { session } = useAuth();
  if (!session?.user.roles.includes('Customer')) return <Redirect href="/login" />;
  return <View style={s.page}>
    <View style={s.content}>
      <View style={s.panel}>
        <Text style={s.label}>Full name</Text>
        <Text selectable style={s.heading}>{session.user.fullName}</Text>
        <Text style={s.label}>Email address</Text>
        <Text selectable style={s.heading}>{session.user.email}</Text>
      </View>
    </View>
  </View>;
}

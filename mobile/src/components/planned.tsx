import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/providers/auth-provider';
import { Button, styles as s } from './shop';

export function Planned({ title }: { title: string }) {
  const { session } = useAuth();
  return <SafeAreaView style={s.page}>
    <View style={s.content}>
      <Text style={s.title}>{title}</Text>
      <View style={s.panel}>
        <Text style={s.heading}>Coming soon</Text>
        <Text style={s.muted}>{title === 'Cart' ? 'Saving items to your cart will be available in a future update.' :
          'Order history will appear here once checkout is available.'}</Text>
        <Button label="Explore products" action={() => router.navigate('/explore')} />
        {!session && <Button label="Sign in to your account" light action={() => router.push('/login')} />}
      </View>
    </View>
  </SafeAreaView>;
}

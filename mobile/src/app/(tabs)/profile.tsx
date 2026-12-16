import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, styles as s } from '@/components/shop';
import { useAuth } from '@/providers/auth-provider';

export default function Profile() {
  const { session, signOut, error } = useAuth();
  return <SafeAreaView style={s.page} edges={['top']}>
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.title}>Profile</Text>
      <View style={s.panel}>
        {session ? <>
          <Text style={s.label}>CUSTOMER ACCOUNT</Text>
          <Text style={s.heading}>{session.user.fullName}</Text>
          <Text style={s.muted}>{session.user.email}</Text>
          <Button label="Account details" action={() => router.push('/account')} />
          <Button light label="Sign out" action={signOut} />
        </> : <>
          <Text style={s.heading}>Welcome to CommerceHub</Text>
          <Text style={s.muted}>Browse as a guest or sign in to your customer account.</Text>
          {error && <Text style={s.muted}>{error}</Text>}
          <Button label="Sign in" action={() => router.push('/login')} />
          <Button label="Register" light action={() => router.push('/signup')} />
        </>}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

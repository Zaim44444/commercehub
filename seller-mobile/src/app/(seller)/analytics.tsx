import { Text, View } from 'react-native';
import { Screen, Future, s } from '@/components/centre';
import { useSeller, type Summary } from '@/lib/seller';

export default function Analytics() {
  const state = useSeller<Summary>('dashboard');
  return <Screen title="Analytics" state={state}>
    <View style={s.card}>
      <Text style={s.heading}>Product registrations</Text>
      {state.data?.days.map(day => <View key={day.date} style={s.row}>
        <Text style={[s.muted,{flex:1}]}>{day.date}</Text><Text style={s.label}>{day.count}</Text>
      </View>)}
    </View>
    <Future title="Sales reports" />
    <Future title="Order analytics" />
  </Screen>;
}

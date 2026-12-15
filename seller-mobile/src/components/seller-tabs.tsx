import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

const tabs = [
  ['index', 'Dashboard', 'grid'],
  ['products', 'Products', 'cube'],
  ['orders', 'Orders', 'receipt'],
  ['analytics', 'Analytics', 'bar-chart'],
  ['profile', 'Profile', 'person-circle'],
] as const;

export default function SellerTabs() {
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: '#116553', tabBarInactiveTintColor: '#667580',
      tabBarStyle: { backgroundColor: '#fff', borderTopColor: '#dde7e4' },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
    }}>
      {tabs.map(([name, title, icon]) => (
        <Tabs.Screen key={name} name={name} options={{ title,
          tabBarIcon: ({ color, size }) => <Ionicons name={icon} size={size} color={typeof color === 'string' ? color : '#116553'} />,
        }} />
      ))}
      <Tabs.Screen name="store" options={{ href: null }} />
    </Tabs>
  );
}

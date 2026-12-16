import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

const tabs = [
  ['index', 'Home', 'home-outline'],
  ['explore', 'Explore', 'compass-outline'],
  ['cart', 'Cart', 'bag-handle-outline'],
  ['orders', 'Orders', 'receipt-outline'],
  ['profile', 'Profile', 'person-circle-outline'],
] as const;

export default function AppTabs() {
  return <Tabs screenOptions={{
    headerShown: false, tabBarActiveTintColor: '#116553', tabBarInactiveTintColor: '#647572',
    tabBarStyle: { backgroundColor: '#fff', borderTopColor: '#dde7e4' },
    tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
  }}>
    {tabs.map(([name, title, icon]) => (
      <Tabs.Screen key={name} name={name} options={{ title,
        tabBarIcon: ({ color, size }) => <Ionicons name={icon} size={size} color={typeof color === 'string' ? color : '#116553'} />,
      }} />
    ))}
  </Tabs>;
}

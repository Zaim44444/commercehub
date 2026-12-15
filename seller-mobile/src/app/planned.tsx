import { useLocalSearchParams } from 'expo-router';
import Placeholder from '@/components/seller-placeholder';

export default function Planned() {
  const { title } = useLocalSearchParams<{ title: string }>();
  return <Placeholder title={title || 'Seller tools'} description="Coming soon" />;
}

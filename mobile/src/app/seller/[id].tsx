import { useLocalSearchParams } from 'expo-router';
import { Storefront } from '@/components/discovery';

export default function Seller() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Storefront id={id} />;
}

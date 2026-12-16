import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiRequest } from './api';

export type Product = {
  id: number; name: string; description: string | null; priceText: string; inStock: boolean;
  sellerId: string; storeName: string | null; imageId: string | null;
};
type Store = { id: string; storeName: string | null; description: string | null };
type Page = { items: Product[]; page: number; totalCount: number; totalPages: number };
export type Sort = 'newest' | 'priceAsc' | 'priceDesc';
export type Filters = { search: string; minPrice: string; maxPrice: string; sort: Sort };
const root = '/api/catalog';

export function useProducts(filters: Filters, sellerId?: string, enabled = true) {
  const path = sellerId === undefined ? root : root + '/sellers/' + encodeURIComponent(sellerId);
  return useInfiniteQuery({
    queryKey: ['products', sellerId, filters],
    initialPageParam: 1,
    enabled,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ page: String(pageParam), pageSize: '20' });
      for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
      return apiRequest<Page>(path + '/products?' + params.toString(), { signal });
    },
    getNextPageParam: page => page.page < page.totalPages ? page.page + 1 : undefined,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ['product', id],
    queryFn: ({ signal }) => apiRequest<Product>(root + '/products/' + encodeURIComponent(id), { signal }),
    refetchOnMount: 'always',
  });
}

export function useStore(id: string) {
  return useQuery({
    queryKey: ['store', id],
    queryFn: ({ signal }) => apiRequest<Store>(root + '/sellers/' + encodeURIComponent(id), { signal }),
    refetchOnMount: 'always',
  });
}

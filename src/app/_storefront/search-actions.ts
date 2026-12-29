'use server';

import { headers } from 'next/headers';
import { getScopedDb } from '@/lib/db/tenant-db';

export type SearchSuggestion = {
  id: string;
  name: string;
  price: number;
  imageUrl: string | null;
};

export async function searchSuggestionsAction(query: string): Promise<SearchSuggestion[]> {
  if (!query || query.trim().length < 2) return [];

  const headerList = await headers();
  const tenantId = headerList.get('x-tenant-id');
  if (!tenantId) return [];

  const db = getScopedDb(tenantId);
  const products = await db.product.findMany({
    where: {
      tenantId,
      status: 'active',
      OR: [
        { name: { contains: query.trim(), mode: 'insensitive' } },
        { category: { name: { contains: query.trim(), mode: 'insensitive' } } },
      ],
    },
    select: {
      id: true,
      name: true,
      variants: { select: { price: true }, orderBy: { price: 'asc' }, take: 1 },
      media: { where: { type: 'image' }, select: { url: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
    },
    take: 5,
    orderBy: { name: 'asc' },
  });

  return products.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.variants[0]?.price ?? 0,
    imageUrl: p.media[0]?.url ?? null,
  }));
}

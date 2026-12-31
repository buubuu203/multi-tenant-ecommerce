'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import type { TenantProduct } from './get-tenant-products';

const STORAGE_KEY = 'poprint_compare';
const MAX_COMPARE = 4;

function readIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

function writeIds(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {}
}

type CompareContextValue = {
  ids: string[];
  has: (productId: string) => boolean;
  toggle: (productId: string) => void;
  clear: () => void;
  count: number;
  isFull: boolean;
  products: TenantProduct[];
  setProducts: (products: TenantProduct[]) => void;
};

const CompareContext = createContext<CompareContextValue>({
  ids: [],
  has: () => false,
  toggle: () => {},
  clear: () => {},
  count: 0,
  isFull: false,
  products: [],
  setProducts: () => {},
});

export function CompareProvider({ children, allProducts }: { children: ReactNode; allProducts: TenantProduct[] }) {
  const [ids, setIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setIds(readIds());
    setHydrated(true);
  }, []);

  const has = useCallback((productId: string) => ids.includes(productId), [ids]);

  const toggle = useCallback((productId: string) => {
    setIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : prev.length < MAX_COMPARE
          ? [...prev, productId]
          : prev;
      writeIds(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setIds([]);
    writeIds([]);
  }, []);

  const products = hydrated
    ? ids.map((id) => allProducts.find((p) => p.id === id)).filter((p): p is TenantProduct => p != null)
    : [];

  return (
    <CompareContext.Provider
      value={{
        ids,
        has,
        toggle,
        clear,
        count: ids.length,
        isFull: ids.length >= MAX_COMPARE,
        products,
        setProducts: () => {},
      }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  return useContext(CompareContext);
}

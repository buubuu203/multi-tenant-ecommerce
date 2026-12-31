'use client';

import { useEffect, useState } from 'react';
import { Icon, type IconName } from './Icon';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { getStoreStats } from './store-stats-actions';

type Stats = {
  productCount: number;
  customerCount: number;
  fulfilledOrders: number;
  reviewCount: number;
};

function formatCount(n: number): string {
  if (n >= 1000) return `${Math.floor(n / 100) * 100}+`;
  if (n >= 100) return `${Math.floor(n / 10) * 10}+`;
  if (n >= 10) return `${n}+`;
  return String(n);
}

function StatItem({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="ibox" style={{ width: 40, height: 40 }}>
        <Icon name={icon} size={20} />
      </span>
      <span className="text-2xl font-bold tabular-nums" style={{ color: 'var(--ink-0)' }}>
        {value}
      </span>
      <span className="text-xs" style={{ color: 'var(--ink-2)' }}>
        {label}
      </span>
    </div>
  );
}

export function StoreStats() {
  const dict = useDictionary();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    getStoreStats().then((s) => s && setStats(s));
  }, []);

  if (!stats) return null;
  const { productCount, customerCount, fulfilledOrders, reviewCount } = stats;
  if (productCount + customerCount + fulfilledOrders + reviewCount === 0) return null;

  const storeStatsDict = dict.storeStats as Record<string, string> | undefined;

  return (
    <section
      className="glass grid grid-cols-2 gap-6 sm:grid-cols-4"
      style={{ borderRadius: 'var(--radius-card)', padding: '24px 20px' }}
    >
      {productCount > 0 && (
        <StatItem
          icon="tag"
          value={formatCount(productCount)}
          label={storeStatsDict?.products ?? 'Sản phẩm'}
        />
      )}
      {fulfilledOrders > 0 && (
        <StatItem
          icon="box"
          value={formatCount(fulfilledOrders)}
          label={storeStatsDict?.ordersCompleted ?? 'Đơn hoàn thành'}
        />
      )}
      {customerCount > 0 && (
        <StatItem
          icon="person"
          value={formatCount(customerCount)}
          label={storeStatsDict?.customers ?? 'Khách hàng'}
        />
      )}
      {reviewCount > 0 && (
        <StatItem
          icon="heart"
          value={formatCount(reviewCount)}
          label={storeStatsDict?.reviews ?? 'Đánh giá'}
        />
      )}
    </section>
  );
}

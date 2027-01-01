import type { AnalyticsRange } from './date-range';

export type PeriodComparison = {
  currentOrders: number;
  previousOrders: number;
  currentValue: number;
  previousValue: number;
  currentCustomers: number;
  previousCustomers: number;
  ordersDelta: number | null;
  valueDelta: number | null;
  customersDelta: number | null;
};

export function previousPeriodRange(range: AnalyticsRange): { start: Date; end: Date } {
  const durationMs = range.end.getTime() - range.start.getTime();
  return {
    start: new Date(range.start.getTime() - durationMs),
    end: new Date(range.start.getTime()),
  };
}

function deltaPercent(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
}

export function computeComparison(
  current: { orders: number; value: number; customers: number },
  previous: { orders: number; value: number; customers: number },
): PeriodComparison {
  return {
    currentOrders: current.orders,
    previousOrders: previous.orders,
    currentValue: current.value,
    previousValue: previous.value,
    currentCustomers: current.customers,
    previousCustomers: previous.customers,
    ordersDelta: deltaPercent(current.orders, previous.orders),
    valueDelta: deltaPercent(current.value, previous.value),
    customersDelta: deltaPercent(current.customers, previous.customers),
  };
}

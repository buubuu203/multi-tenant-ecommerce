'use client';

const VISITOR_KEY = 'poprint_vid';
const SESSION_KEY = 'poprint_sid';
const SESSION_TS_KEY = 'poprint_sts';
const UTM_KEY = 'poprint_utm';
const INTERNAL_KEY = 'poprint_internal';
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

function uuid(): string {
  return crypto.randomUUID();
}

function getDeviceType(): string {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function getOrCreate(key: string, factory: () => string): string {
  try {
    const v = localStorage.getItem(key);
    if (v) return v;
    const n = factory();
    localStorage.setItem(key, n);
    return n;
  } catch {
    return factory();
  }
}

function getVisitorId(): string {
  return getOrCreate(VISITOR_KEY, uuid);
}

function getSessionId(): string {
  try {
    const now = Date.now();
    const lastTs = Number(localStorage.getItem(SESSION_TS_KEY) || '0');
    const sid = localStorage.getItem(SESSION_KEY);
    if (sid && now - lastTs < SESSION_TIMEOUT_MS) {
      localStorage.setItem(SESSION_TS_KEY, String(now));
      return sid;
    }
    const newSid = uuid();
    localStorage.setItem(SESSION_KEY, newSid);
    localStorage.setItem(SESSION_TS_KEY, String(now));
    return newSid;
  } catch {
    return uuid();
  }
}

function isNewSession(): boolean {
  try {
    const lastTs = Number(localStorage.getItem(SESSION_TS_KEY) || '0');
    return lastTs === 0 || Date.now() - lastTs >= SESSION_TIMEOUT_MS;
  } catch {
    return true;
  }
}

function captureUtm(): { source?: string; medium?: string; campaign?: string } {
  try {
    const stored = localStorage.getItem(UTM_KEY);
    if (stored) {
      const lastTs = Number(localStorage.getItem(SESSION_TS_KEY) || '0');
      if (Date.now() - lastTs < SESSION_TIMEOUT_MS) {
        return JSON.parse(stored);
      }
    }
  } catch { /* ignore */ }

  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  const s = params.get('utm_source');
  const m = params.get('utm_medium');
  const c = params.get('utm_campaign');
  if (s) utm.source = s.slice(0, 100);
  if (m) utm.medium = m.slice(0, 100);
  if (c) utm.campaign = c.slice(0, 100);

  if (!utm.source) {
    try {
      const ref = document.referrer;
      if (ref) {
        const refHost = new URL(ref).hostname;
        if (refHost && refHost !== window.location.hostname) {
          utm.source = refHost.slice(0, 100);
        }
      }
    } catch { /* ignore */ }
  }

  if (!utm.source) utm.source = 'direct';

  try {
    localStorage.setItem(UTM_KEY, JSON.stringify(utm));
  } catch { /* ignore */ }

  return utm;
}

export function isInternalVisitor(): boolean {
  try {
    if (localStorage.getItem(INTERNAL_KEY) === '1') return true;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('internal') === '1') {
        localStorage.setItem(INTERNAL_KEY, '1');
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export type TrackEvent = {
  eventName: 'storefront_visited' | 'product_viewed' | 'add_to_cart' | 'checkout_started' | 'order_placed';
  productId?: string;
  productVariantId?: string;
  orderId?: string;
  quantity?: number;
  surface?: string;
};

const sentIds = new Set<string>();

export function trackEvent(event: TrackEvent, clerkSignedIn?: boolean): void {
  if (typeof window === 'undefined') return;

  const visitorId = getVisitorId();
  const sessionId = getSessionId();
  const utm = captureUtm();
  const id = uuid();

  if (sentIds.has(id)) return;
  sentIds.add(id);
  if (sentIds.size > 500) sentIds.clear();

  const payload = {
    id,
    eventName: event.eventName,
    visitorId,
    sessionId,
    productId: event.productId,
    productVariantId: event.productVariantId,
    orderId: event.orderId,
    quantity: event.quantity,
    surface: event.surface,
    source: utm.source,
    medium: utm.medium,
    campaign: utm.campaign,
    deviceType: getDeviceType(),
    isInternal: clerkSignedIn || isInternalVisitor(),
  };

  const body = JSON.stringify(payload);
  if (body.length > 4096) return;

  try {
    const sent = navigator.sendBeacon('/collect', body);
    if (!sent) {
      fetch('/collect', { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  } catch {
    fetch('/collect', { method: 'POST', body, keepalive: true }).catch(() => {});
  }
}

export function trackStorefrontVisited(clerkSignedIn?: boolean): void {
  trackEvent({ eventName: 'storefront_visited' }, clerkSignedIn);
}

export function trackProductViewed(productId: string, clerkSignedIn?: boolean): void {
  trackEvent({ eventName: 'product_viewed', productId }, clerkSignedIn);
}

export function trackAddToCart(productId: string, productVariantId: string, quantity: number, surface: string, clerkSignedIn?: boolean): void {
  trackEvent({ eventName: 'add_to_cart', productId, productVariantId, quantity, surface }, clerkSignedIn);
}

export function trackCheckoutStarted(clerkSignedIn?: boolean): void {
  trackEvent({ eventName: 'checkout_started' }, clerkSignedIn);
}

export function trackOrderPlaced(orderId: string, clerkSignedIn?: boolean): void {
  trackEvent({ eventName: 'order_placed', orderId }, clerkSignedIn);
}

export function clearTrackingData(): void {
  try {
    localStorage.removeItem(VISITOR_KEY);
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_TS_KEY);
    localStorage.removeItem(UTM_KEY);
  } catch { /* ignore */ }
}

export function getStoredVisitorId(): string | null {
  try {
    return localStorage.getItem(VISITOR_KEY);
  } catch {
    return null;
  }
}

export { isNewSession };

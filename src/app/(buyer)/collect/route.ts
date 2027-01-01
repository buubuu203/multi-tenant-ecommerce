import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { getScopedDb } from '@/lib/db/tenant-db';
import { checkRateLimit } from '@/lib/rate-limit';
import { auth } from '@clerk/nextjs/server';

const VALID_EVENTS = new Set([
  'storefront_visited',
  'product_viewed',
  'add_to_cart',
  'checkout_started',
  'order_placed',
]);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BOT_PATTERNS = /bot|crawl|spider|slurp|lighthouse|pagespeed|headless|phantom|prerender|wget|curl/i;

function isBot(ua: string | null): boolean {
  if (!ua) return false;
  return BOT_PATTERNS.test(ua);
}

export async function POST(request: NextRequest) {
  try {
    const headerList = await headers();
    const tenantId = headerList.get('x-tenant-id');
    if (!tenantId) return new NextResponse(null, { status: 204 });

    const ua = headerList.get('user-agent');
    if (isBot(ua)) return new NextResponse(null, { status: 204 });

    const contentLength = headerList.get('content-length');
    if (contentLength && Number(contentLength) > 4096) {
      return new NextResponse(null, { status: 204 });
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return new NextResponse(null, { status: 204 });
    }

    const {
      id,
      eventName,
      visitorId,
      sessionId,
      productId,
      productVariantId,
      orderId,
      quantity,
      surface,
      source,
      medium,
      campaign,
      deviceType,
      isInternal: clientInternal,
    } = body as Record<string, unknown>;

    if (typeof id !== 'string' || !UUID_RE.test(id)) return new NextResponse(null, { status: 204 });
    if (typeof eventName !== 'string' || !VALID_EVENTS.has(eventName)) return new NextResponse(null, { status: 204 });
    if (typeof visitorId !== 'string' || !UUID_RE.test(visitorId)) return new NextResponse(null, { status: 204 });
    if (typeof sessionId !== 'string' || !UUID_RE.test(sessionId)) return new NextResponse(null, { status: 204 });
    if (typeof deviceType !== 'string' || !['mobile', 'tablet', 'desktop'].includes(deviceType)) {
      return new NextResponse(null, { status: 204 });
    }

    const rl = checkRateLimit(`track:${visitorId}`, 120, 60_000);
    if (!rl.allowed) return new NextResponse(null, { status: 204 });

    const db = getScopedDb(tenantId);

    if (productId != null) {
      if (typeof productId !== 'string' || !UUID_RE.test(productId)) return new NextResponse(null, { status: 204 });
      const exists = await db.product.findFirst({ where: { id: productId, tenantId }, select: { id: true } });
      if (!exists) return new NextResponse(null, { status: 204 });
    }

    if (productVariantId != null) {
      if (typeof productVariantId !== 'string' || !UUID_RE.test(productVariantId)) return new NextResponse(null, { status: 204 });
      const exists = await db.productVariant.findFirst({ where: { id: productVariantId, tenantId }, select: { id: true } });
      if (!exists) return new NextResponse(null, { status: 204 });
    }

    if (orderId != null && eventName === 'order_placed') {
      if (typeof orderId !== 'string' || !UUID_RE.test(orderId)) return new NextResponse(null, { status: 204 });
      const order = await db.order.findFirst({
        where: {
          id: orderId,
          tenantId,
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
        select: { id: true },
      });
      if (!order) return new NextResponse(null, { status: 204 });
    }

    let isInternalFlag = Boolean(clientInternal);
    if (!isInternalFlag) {
      try {
        const { userId } = await auth();
        if (userId) isInternalFlag = true;
      } catch { /* ignore */ }
    }

    const str = (v: unknown, max = 100): string | undefined =>
      typeof v === 'string' ? v.slice(0, max) || undefined : undefined;

    await db.storefrontEvent.create({
      data: {
        id: id as string,
        tenantId,
        eventName: eventName as 'storefront_visited' | 'product_viewed' | 'add_to_cart' | 'checkout_started' | 'order_placed',
        visitorId: visitorId as string,
        sessionId: sessionId as string,
        productId: (productId as string) ?? undefined,
        productVariantId: (productVariantId as string) ?? undefined,
        orderId: eventName === 'order_placed' ? (orderId as string) ?? undefined : undefined,
        quantity: eventName === 'add_to_cart' && typeof quantity === 'number' ? quantity : undefined,
        surface: str(surface),
        source: str(source),
        medium: str(medium),
        campaign: str(campaign),
        deviceType: deviceType as string,
        isInternal: isInternalFlag,
      },
    }).catch(() => {
      // Duplicate id or other constraint violation — silently ignore
    });
  } catch {
    // Never surface errors to the client
  }

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest) {
  try {
    const headerList = await headers();
    const tenantId = headerList.get('x-tenant-id');
    if (!tenantId) return new NextResponse(null, { status: 204 });

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return new NextResponse(null, { status: 204 });
    }

    const { visitorId } = body;
    if (typeof visitorId !== 'string' || !UUID_RE.test(visitorId)) {
      return new NextResponse(null, { status: 204 });
    }

    const db = getScopedDb(tenantId);
    await db.storefrontEvent.deleteMany({
      where: { tenantId, visitorId },
    });
  } catch {
    // ignore
  }

  return new NextResponse(null, { status: 204 });
}

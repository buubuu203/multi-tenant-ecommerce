import { ImageResponse } from 'next/og';
import { getTenantProduct } from '../../../_storefront/get-tenant-products';
import { getCurrentTenant } from '../../../_storefront/get-current-tenant';
import { resolveBranding } from '../../../_storefront/resolve-branding';

export const runtime = 'nodejs';
export const alt = 'Product image';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OgImage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  const [product, tenant] = await Promise.all([
    getTenantProduct(productId),
    getCurrentTenant(),
  ]);

  if (!product || !tenant) {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f5f5f5',
            fontSize: 48,
            color: '#333',
          }}
        >
          Product not found
        </div>
      ),
      { ...size },
    );
  }

  const branding = resolveBranding(tenant, tenant.branding);
  const image = product.media.find((m) => m.type === 'image');
  const price = product.variants[0]?.price;
  const priceStr = price ? `${price.toLocaleString('vi-VN')} ₫` : '';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: 'white',
          fontFamily: 'sans-serif',
        }}
      >
        {image && (
          <div style={{ width: '50%', height: '100%', display: 'flex' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.url}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
        )}
        <div
          style={{
            width: image ? '50%' : '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '60px',
            gap: '24px',
          }}
        >
          <div
            style={{
              fontSize: 20,
              color: branding.primaryColor,
              fontWeight: 700,
              textTransform: 'uppercase' as const,
              letterSpacing: '0.05em',
            }}
          >
            {branding.storeName}
          </div>
          <div
            style={{
              fontSize: 42,
              fontWeight: 700,
              color: '#1a1a1a',
              lineHeight: 1.2,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {product.name}
          </div>
          {priceStr && (
            <div
              style={{
                fontSize: 36,
                fontWeight: 600,
                color: branding.primaryColor,
              }}
            >
              {priceStr}
            </div>
          )}
          {product.category && (
            <div
              style={{
                fontSize: 18,
                color: '#666',
                padding: '8px 16px',
                background: '#f0f0f0',
                borderRadius: '20px',
                alignSelf: 'flex-start',
              }}
            >
              {product.category}
            </div>
          )}
        </div>
      </div>
    ),
    { ...size },
  );
}

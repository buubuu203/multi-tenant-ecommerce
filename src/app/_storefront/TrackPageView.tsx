'use client';

import { useEffect, useRef } from 'react';
import { useConsent } from './consent-context';
import { trackStorefrontVisited, trackProductViewed, isNewSession } from './tracking';

export function TrackStorefrontVisit() {
  const { consent } = useConsent();
  const fired = useRef(false);

  useEffect(() => {
    if (consent !== 'granted') return;
    if (fired.current) return;
    fired.current = true;

    if (isNewSession()) {
      trackStorefrontVisited();
    }
  }, [consent]);

  return null;
}

export function TrackProductView({ productId }: { productId: string }) {
  const { consent } = useConsent();
  const fired = useRef(false);

  useEffect(() => {
    if (consent !== 'granted') return;
    if (fired.current) return;
    fired.current = true;

    trackProductViewed(productId);
  }, [consent, productId]);

  return null;
}

'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { clearTrackingData, getStoredVisitorId } from './tracking';

const CONSENT_KEY = 'poprint_consent';
const CONSENT_VERSION = 1;
const DECLINE_TTL_DAYS = 180;

type ConsentState = 'unknown' | 'granted' | 'declined';
type StoredConsent = { state: 'granted' | 'declined'; version: number; timestamp: number };

function readConsent(): ConsentState {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return 'unknown';
    const parsed: StoredConsent = JSON.parse(raw);
    if (parsed.version !== CONSENT_VERSION) return 'unknown';
    if (parsed.state === 'declined') {
      const elapsed = Date.now() - parsed.timestamp;
      if (elapsed > DECLINE_TTL_DAYS * 24 * 60 * 60 * 1000) return 'unknown';
    }
    return parsed.state;
  } catch {
    return 'unknown';
  }
}

function writeConsent(state: 'granted' | 'declined'): void {
  try {
    const stored: StoredConsent = { state, version: CONSENT_VERSION, timestamp: Date.now() };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(stored));
  } catch { /* ignore */ }
}

type ConsentContextValue = {
  consent: ConsentState;
  grant: () => void;
  decline: () => void;
  withdraw: () => void;
};

const ConsentContext = createContext<ConsentContextValue>({
  consent: 'unknown',
  grant: () => {},
  decline: () => {},
  withdraw: () => {},
});

export function useConsent() {
  return useContext(ConsentContext);
}

export function ConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setConsent] = useState<ConsentState>('unknown');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setConsent(readConsent());
    setMounted(true);
  }, []);

  const grant = useCallback(() => {
    writeConsent('granted');
    setConsent('granted');
  }, []);

  const decline = useCallback(() => {
    writeConsent('declined');
    setConsent('declined');
  }, []);

  const withdraw = useCallback(async () => {
    const visitorId = getStoredVisitorId();
    clearTrackingData();
    try {
      localStorage.removeItem(CONSENT_KEY);
    } catch { /* ignore */ }
    setConsent('unknown');

    if (visitorId) {
      try {
        await fetch('/collect', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ visitorId }),
        });
      } catch { /* ignore */ }
    }
  }, []);

  if (!mounted) {
    return (
      <ConsentContext.Provider value={{ consent: 'unknown', grant, decline, withdraw }}>
        {children}
      </ConsentContext.Provider>
    );
  }

  return (
    <ConsentContext.Provider value={{ consent, grant, decline, withdraw }}>
      {children}
    </ConsentContext.Provider>
  );
}

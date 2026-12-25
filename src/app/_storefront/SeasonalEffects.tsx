'use client';

import { useEffect, useRef } from 'react';

export type SeasonalEffectType =
  | 'snow' | 'money' | 'hearts' | 'sakura'
  | 'confetti' | 'fireflies' | 'leaves'
  | 'none';

type ParticleConfig = {
  count: number;
  minSize: number;
  maxSize: number;
  minDuration: number;
  maxDuration: number;
  emojis?: string[];
  className: string;
};

const EFFECTS: Record<Exclude<SeasonalEffectType, 'none'>, ParticleConfig> = {
  snow: {
    count: 20,
    minSize: 3,
    maxSize: 7,
    minDuration: 10,
    maxDuration: 18,
    className: 'seasonal-snow',
  },
  money: {
    count: 12,
    minSize: 12,
    maxSize: 18,
    minDuration: 10,
    maxDuration: 16,
    emojis: ['💰', '🧧', '💵', '🪙'],
    className: 'seasonal-money',
  },
  hearts: {
    count: 10,
    minSize: 10,
    maxSize: 16,
    minDuration: 12,
    maxDuration: 20,
    emojis: ['❤️', '💕', '💗', '💖'],
    className: 'seasonal-heart',
  },
  sakura: {
    count: 14,
    minSize: 10,
    maxSize: 16,
    minDuration: 12,
    maxDuration: 20,
    emojis: ['🌸', '💮'],
    className: 'seasonal-sakura',
  },
  confetti: {
    count: 15,
    minSize: 6,
    maxSize: 10,
    minDuration: 8,
    maxDuration: 14,
    className: 'seasonal-confetti',
  },
  fireflies: {
    count: 12,
    minSize: 3,
    maxSize: 6,
    minDuration: 6,
    maxDuration: 12,
    className: 'seasonal-firefly',
  },
  leaves: {
    count: 10,
    minSize: 14,
    maxSize: 20,
    minDuration: 12,
    maxDuration: 20,
    emojis: ['🍂', '🍁', '🍃'],
    className: 'seasonal-leaf',
  },
};

function resolveAutoEffect(): SeasonalEffectType {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if ((m === 12 && d >= 15) || (m === 1 && d <= 5)) return 'snow';
  if ((m === 1 && d >= 15) || (m === 2 && d <= 15)) return 'money';
  if (m === 2 && d >= 1 && d <= 20) return 'hearts';
  if (m >= 3 && m <= 4) return 'sakura';
  if (m >= 9 && m <= 11) return 'leaves';
  return 'none';
}

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function SeasonalEffects({ effect }: { effect: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const resolvedEffect: SeasonalEffectType =
    !effect || effect === 'auto' ? resolveAutoEffect() : (effect as SeasonalEffectType);

  useEffect(() => {
    if (resolvedEffect === 'none' || !containerRef.current) return;
    const config = EFFECTS[resolvedEffect];
    if (!config) return;

    const container = containerRef.current;
    const particles: HTMLSpanElement[] = [];

    for (let i = 0; i < config.count; i++) {
      const el = document.createElement('span');
      el.className = `seasonal-particle ${config.className}`;
      const size = rand(config.minSize, config.maxSize);
      const drift = rand(-80, 80);
      const duration = rand(config.minDuration, config.maxDuration);
      const delay = rand(0, duration);
      const left = rand(0, 100);

      el.style.cssText = [
        `--size:${size}px`,
        `--drift:${drift}px`,
        `--rotate-start:${rand(-25, 25)}deg`,
        `left:${left}%`,
        `animation-duration:${duration}s`,
        `animation-delay:${delay}s`,
      ].join(';');

      if (config.emojis) {
        el.textContent = pick(config.emojis);
      }
      if (resolvedEffect === 'confetti') {
        const colors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff6fb5', '#c084fc'];
        el.style.setProperty('--confetti-color', pick(colors));
      }
      particles.push(el);
      container.appendChild(el);
    }

    return () => {
      particles.forEach((p) => p.remove());
    };
  }, [resolvedEffect]);

  if (resolvedEffect === 'none') return null;

  return <div ref={containerRef} className="seasonal-effects-container" />;
}

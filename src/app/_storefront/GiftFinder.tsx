'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { TenantProduct } from './get-tenant-products';
import { MediaThumbnail } from './ProductList';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import {
  findGiftRecommendations,
  GIFT_BUDGETS,
  GIFT_OCCASIONS,
  GIFT_STYLES,
  type GiftBudget,
  type GiftOccasion,
  type GiftStyle,
} from '@/lib/gift-finder';
import { Icon } from './Icon';

function formatVnd(price: number): string {
  return `${price.toLocaleString('vi-VN')} ₫`;
}

function parseChoice<T extends string>(choices: readonly T[], value: string): T | '' {
  return choices.find((choice) => choice === value) ?? '';
}

export function GiftFinder({ products }: { products: TenantProduct[] }) {
  const dict = useDictionary();
  const [budget, setBudget] = useState<GiftBudget | ''>('');
  const [occasion, setOccasion] = useState<GiftOccasion | ''>('');
  const [style, setStyle] = useState<GiftStyle | ''>('');
  const [validationError, setValidationError] = useState(false);
  const [submittedFilters, setSubmittedFilters] = useState<{
    budget: GiftBudget;
    occasion: GiftOccasion;
    style: GiftStyle;
  } | null>(null);

  const recommendations = submittedFilters
    ? findGiftRecommendations(products, submittedFilters)
    : [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!budget || !occasion || !style) return;
    if (budget === 'any' && occasion === 'any' && style === 'any') {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    setSubmittedFilters({ budget, occasion, style });
  }

  function resetQuiz() {
    setBudget('');
    setOccasion('');
    setStyle('');
    setValidationError(false);
    setSubmittedFilters(null);
  }

  return (
    <section
      className="glass mx-auto mt-8 w-full max-w-6xl overflow-hidden"
      style={{ borderRadius: 'var(--radius-tile)' }}
      aria-labelledby="gift-finder-title"
    >
      <div
        className="flex items-start gap-3 p-4 sm:p-6"
        style={{
          background: 'linear-gradient(135deg, var(--accent, var(--ink))0a, transparent 60%)',
        }}
      >
        <span
          className="ibox mt-0.5"
          style={{
            background: 'var(--accent, var(--ink))',
            color: 'var(--accent-on, var(--on-ink))',
          }}
        >
          <Icon name="gift" size={20} />
        </span>
        <div>
          <h2 id="gift-finder-title" className="section-heading">
            {dict.giftFinder.title}
          </h2>
          <p className="mt-1 max-w-3xl text-sm" style={{ color: 'var(--ink-2)' }}>
            {dict.giftFinder.description}
          </p>
        </div>
      </div>

      <div className="p-4 sm:px-6 sm:pb-6">

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="form-field">
          <span className="field-label">{dict.giftFinder.budgetLabel}</span>
          <select
            required
            value={budget}
            onChange={(event) => {
              const next = parseChoice(GIFT_BUDGETS, event.currentTarget.value);
              setBudget(next);
              setValidationError(false);
              setSubmittedFilters(null);
            }}
            className="field-glass field-glass-lg"
          >
            <option value="">{dict.giftFinder.chooseAnswer}</option>
            <option value="under_300k">{dict.giftFinder.budget300k}</option>
            <option value="under_700k">{dict.giftFinder.budget700k}</option>
            <option value="under_1500k">{dict.giftFinder.budget1500k}</option>
            <option value="any">{dict.giftFinder.noPreference}</option>
          </select>
        </label>

        <label className="form-field">
          <span className="field-label">{dict.giftFinder.occasionLabel}</span>
          <select
            required
            value={occasion}
            onChange={(event) => {
              const next = parseChoice(GIFT_OCCASIONS, event.currentTarget.value);
              setOccasion(next);
              setValidationError(false);
              setSubmittedFilters(null);
            }}
            className="field-glass field-glass-lg"
          >
            <option value="">{dict.giftFinder.chooseAnswer}</option>
            <option value="birthday">{dict.giftFinder.birthday}</option>
            <option value="anniversary">{dict.giftFinder.anniversary}</option>
            <option value="thanks">{dict.giftFinder.thanks}</option>
            <option value="celebration">{dict.giftFinder.celebration}</option>
            <option value="any">{dict.giftFinder.noPreference}</option>
          </select>
        </label>

        <label className="form-field">
          <span className="field-label">{dict.giftFinder.styleLabel}</span>
          <select
            required
            value={style}
            onChange={(event) => {
              const next = parseChoice(GIFT_STYLES, event.currentTarget.value);
              setStyle(next);
              setValidationError(false);
              setSubmittedFilters(null);
            }}
            className="field-glass field-glass-lg"
          >
            <option value="">{dict.giftFinder.chooseAnswer}</option>
            <option value="cute">{dict.giftFinder.cute}</option>
            <option value="minimal">{dict.giftFinder.minimal}</option>
            <option value="colorful">{dict.giftFinder.colorful}</option>
            <option value="classic">{dict.giftFinder.classic}</option>
            <option value="any">{dict.giftFinder.noPreference}</option>
          </select>
        </label>

        <button type="submit" className="btn-primary cta mt-auto min-h-12 justify-center">
          <Icon name="search" size={17} />
          {dict.giftFinder.submit}
        </button>
        {validationError && (
          <p
            role="alert"
            className="text-sm sm:col-span-2 lg:col-span-4"
            style={{ color: 'var(--danger)' }}
          >
            {dict.giftFinder.chooseFilter}
          </p>
        )}
      </form>

      {submittedFilters && (
        <div className="mt-6" aria-live="polite">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="section-heading">{dict.giftFinder.resultsTitle}</h3>
            <button type="button" className="text-sm underline" onClick={resetQuiz}>
              {dict.giftFinder.reset}
            </button>
          </div>

          {recommendations.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
              {dict.giftFinder.noResults}
            </p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recommendations.map(({ product, price, occasionTerms, styleTerms }) => {
                const primaryMedia = product.media[0];
                const evidence = [
                  ...(occasionTerms.length
                    ? [dict.giftFinder.occasionMatch.replace('{terms}', occasionTerms.join(', '))]
                    : []),
                  ...(styleTerms.length
                    ? [dict.giftFinder.styleMatch.replace('{terms}', styleTerms.join(', '))]
                    : []),
                ];

                return (
                  <li
                    key={product.id}
                    className="glass flex min-w-0 items-center gap-3 p-3"
                    style={{ borderRadius: 'var(--radius-list)' }}
                  >
                    <Link
                      href={`/products/${product.id}`}
                      className="block w-20 flex-none overflow-hidden"
                      style={{ borderRadius: 'var(--radius-field)' }}
                      aria-label={`${dict.giftFinder.viewProduct}: ${product.name}`}
                    >
                      {primaryMedia ? (
                        <MediaThumbnail media={primaryMedia} alt={product.name} />
                      ) : (
                        <span
                          className="flex aspect-square items-center justify-center text-center text-xs"
                          style={{ background: 'var(--field-fill)', color: 'var(--ink-2)' }}
                        >
                          {dict.products.noImage}
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/${product.id}`}
                        className="block break-words text-sm font-semibold underline-offset-2 hover:underline"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-1 text-sm">
                        {dict.giftFinder.priceFrom.replace('{amount}', formatVnd(price))}
                      </p>
                      {evidence.length > 0 && (
                        <p className="mt-1 break-words text-xs" style={{ color: 'var(--ink-2)' }}>
                          {evidence.join(' · ')}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      </div>
    </section>
  );
}

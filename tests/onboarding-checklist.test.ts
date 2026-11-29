// "Thiết lập để mở bán" checklist — pure arithmetic over already-fetched
// facts, no database involved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOnboardingChecklist,
  type OnboardingChecklistInput,
} from '../src/lib/onboarding-checklist';

const ALL_DONE: OnboardingChecklistInput = {
  hasBrandingIdentity: true,
  hasBanner: true,
  hasFooterContact: true,
  hasProductMedia: true,
  hasEnabledShippingMethod: true,
  hasEnabledPaymentMethod: true,
  hasPrivacyNotice: true,
  hasTelegramNotification: true,
};

const NONE_DONE: OnboardingChecklistInput = {
  hasBrandingIdentity: false,
  hasBanner: false,
  hasFooterContact: false,
  hasProductMedia: false,
  hasEnabledShippingMethod: false,
  hasEnabledPaymentMethod: false,
  hasPrivacyNotice: false,
  hasTelegramNotification: false,
};

test('eight steps, matching the board 1:1 with what the page checks', () => {
  const checklist = computeOnboardingChecklist(NONE_DONE);
  assert.equal(checklist.total, 8);
  assert.equal(checklist.steps.length, 8);
});

test('doneCount counts only the done steps', () => {
  assert.equal(computeOnboardingChecklist(ALL_DONE).doneCount, 8);
  assert.equal(computeOnboardingChecklist(NONE_DONE).doneCount, 0);
  assert.equal(
    computeOnboardingChecklist({ ...NONE_DONE, hasBanner: true, hasPrivacyNotice: true }).doneCount,
    2,
  );
});

test('next is the first not-done step, in the fixed doing-order', () => {
  // branding is first in the list; leaving it undone surfaces it as next
  // even though later steps are also undone.
  const checklist = computeOnboardingChecklist({ ...ALL_DONE, hasBrandingIdentity: false });
  assert.equal(checklist.next?.id, 'branding');

  // Completing it moves next on to the following undone step (banner).
  const next = computeOnboardingChecklist({ ...ALL_DONE, hasBanner: false });
  assert.equal(next.next?.id, 'banner');
});

test('next is null once every step is done — 8/8 has nothing left to do', () => {
  const checklist = computeOnboardingChecklist(ALL_DONE);
  assert.equal(checklist.next, null);
  assert.equal(checklist.doneCount, checklist.total);
});

test('telegram is the optional 8th step and is labelled as optional', () => {
  const checklist = computeOnboardingChecklist(NONE_DONE);
  const telegram = checklist.steps.find((step) => step.id === 'telegram');
  assert.ok(telegram);
  assert.match(telegram!.label, /tùy chọn/);
});

test('each step links somewhere the merchant can act on it', () => {
  const checklist = computeOnboardingChecklist(NONE_DONE);
  for (const step of checklist.steps) {
    assert.match(step.href, /^\/tenant-admin/);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateVnShippingLocation } from '../src/lib/vn-address-validation';

test('accepts a ward belonging to a selected province', () => {
  assert.equal(validateVnShippingLocation('Thành phố Hà Nội', 'Phường Hoàn Kiếm'), null);
});

test('accepts a current Ho Chi Minh City province and ward', () => {
  assert.equal(validateVnShippingLocation('Tp Hồ Chí Minh', 'Phường Bến Thành'), null);
});

test('requires a province from the bundled address list', () => {
  assert.equal(validateVnShippingLocation('Hà Nội', 'Phường Hoàn Kiếm'), 'cityRequired');
});

test('rejects a ward that does not belong to the selected province', () => {
  assert.equal(validateVnShippingLocation('Thành phố Hà Nội', 'Phường Bến Nghé'), 'wardRequired');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterAddressOptions } from '../src/lib/address-search';

test('address search matches accented Vietnamese names with unaccented input', () => {
  assert.deepEqual(
    filterAddressOptions(['Thành phố Hồ Chí Minh', 'Thành phố Hà Nội'], 'ho chi minh'),
    ['Thành phố Hồ Chí Minh'],
  );
});

test('address search is case-insensitive and matches within a name', () => {
  assert.deepEqual(filterAddressOptions(['Phường Bến Nghé', 'Phường Hoàn Kiếm'], 'BEN'), [
    'Phường Bến Nghé',
  ]);
});

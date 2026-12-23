import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

test('storefront error page does not promise that checkout created no order or charge', () => {
  const errorPage = readFileSync(resolve(process.cwd(), 'src/app/error.tsx'), 'utf8').replace(
    /\s+/g,
    ' ',
  );

  assert.match(errorPage, /không thể xác nhận/);
  assert.match(errorPage, /href="\/orders"/);
  assert.doesNotMatch(errorPage, /Nothing was ordered|haven&apos;t been charged/);
});

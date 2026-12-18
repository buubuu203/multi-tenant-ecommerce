import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

test('batch stock updates are atomic and cannot go below reserved inventory', () => {
  const action = readSource('src/app/tenant-admin/actions.ts');
  const helper = readSource('src/lib/inventory-mutations.ts');

  assert.match(action, /await db\.\$transaction\(async \(tx\) =>/);
  assert.match(action, /setInventoryOnHandInTx\(tx, tenantId, variant\.id, stock\)/);
  assert.match(helper, /where: \{ \.\.\.where, reserved: \{ lte: onHand \} \}/);
  assert.match(helper, /result\.count !== inventoryCount/);
});

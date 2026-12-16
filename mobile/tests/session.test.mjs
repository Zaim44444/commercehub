import test from 'node:test';
import assert from 'node:assert/strict';
import { customerSession, restoreCustomer, logout } from '../src/lib/session.ts';

const stored = { accessToken: 'fixture', expiresAtUtc: new Date(Date.now() + 60000).toISOString() };
const customer = { roles: ['Customer'] };

test('stored token restores against live account data and skips expired credentials', async () => {
  let calls = 0;
  const load = async token => {
    assert.equal(token, stored.accessToken);
    calls++;
    return customer;
  };
  const restored = await restoreCustomer(JSON.stringify(stored), load);
  assert.equal(restored.user, customer);
  assert.equal(await restoreCustomer(JSON.stringify({ ...stored, expiresAtUtc: 'invalid' }), load), null);
  assert.equal(calls, 1);
  assert.equal(await restoreCustomer(JSON.stringify(stored), async () => ({ roles: ['Vendor'] })), null);
});

test('restore requires a live token and current Customer role', () => {
  assert.deepEqual(customerSession(stored, customer), { ...stored, user: customer });
  for (const roles of [['Admin'], ['Vendor'], []]) assert.equal(customerSession(stored, { roles }), null);
  for (const expiresAtUtc of ['', new Date(0).toISOString()])
    assert.equal(customerSession({ ...stored, expiresAtUtc }, customer), null);
});

test('logout returns to guest and removes saved token', async () => {
  let state = customerSession(stored, customer);
  let persisted = stored;
  await logout(value => { state = value; }, async value => { persisted = value; });
  assert.equal(state, null);
  assert.equal(persisted, null);
});

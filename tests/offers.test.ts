import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { budgetError, deadlineError, filterBrandOffers } from '../src/offerTools.ts';
test('budget preserves invalid input for feedback and rejects malformed or negative amounts', () => {
  for (const value of ['-50', '1.2.3', 'abc', '0', '1.234', '10000001']) assert.ok(budgetError(value), value);
  for (const value of ['', '50', '50.25']) assert.equal(budgetError(value), '');
});
test('deadline rejects past and impossible dates but permits today and flexible deadlines', () => {
  for (const value of ['2020-01-01', '2027-02-30', 'invalid']) assert.ok(deadlineError(value, '2026-12-13'));
  for (const value of ['', '2026-12-13', '2027-01-01']) assert.equal(deadlineError(value, '2026-12-13'), '');
});
test('search and needs-review filter combine and do not include accepted applications', () => {
  const base = { deal: { brand: 'Fizz', product: 'Lime', brief: '' }, acceptedName: null, targetName: null, applications: [{ artistName: 'Mara', status: 'pending' }] };
  const offers = [{ ...base, status: 'open' }, { ...base, status: 'accepted' }];
  assert.equal(filterBrandOffers(offers, ' MARA ', 'review').length, 1);
  assert.equal(filterBrandOffers(offers, 'none', 'all').length, 0);
  assert.equal(filterBrandOffers(offers, 'lime', 'accepted').length, 1);
});

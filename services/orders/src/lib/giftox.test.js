// Whether a paid gift order may make its parcel: the logo step and the booking day decide, never an empty object.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {shipReady} from './giftox.js';

test('shipReady reads the branding step, not the object', () => {
  const now = new Date('2026-12-06T10:00:00Z');
  assert.equal(shipReady({branding: {}}, now), true); // a hydrated order with no branding
  assert.equal(shipReady({branding: {step: 'logo'}}, now), false);
  assert.equal(shipReady({branding: {step: 'approved'}}, now), true);
  assert.equal(shipReady({shipFrom: '2026-12-08T00:00:00+05:30'}, now), false);
});

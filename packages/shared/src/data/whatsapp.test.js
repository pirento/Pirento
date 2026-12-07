// The WhatsApp bot's booking intent: BOOK and a service name gives checkout links.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookMatches, waIntent} from './whatsapp.js';

test('BOOK finds services by the words typed', async () => {
  const {SERVICES} = await import('../catalog/services.js');
  assert.deepEqual(waIntent('book gst registration'), {kind: 'book', query: 'gst registration'});
  assert.deepEqual(waIntent('8'), {kind: 'book', query: ''});
  assert.equal(bookMatches('gst registration', SERVICES)[0].slug, 'gst-registration');
  assert.deepEqual(bookMatches('zzzz qqqq', SERVICES), []);
});

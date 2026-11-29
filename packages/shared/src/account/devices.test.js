// Tests for devices.js: browsers are named plainly.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deviceName} from './devices.js';

test('names common browsers and systems', () => {
  const chrome =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
  assert.equal(deviceName(chrome), 'Chrome on Windows');
  const iphone =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  assert.equal(deviceName(iphone), 'Safari on iPhone');
  assert.equal(deviceName('node'), 'An app or browser');
});

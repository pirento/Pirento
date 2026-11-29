// Tests for examBank.js: every track's bank matches what examRules.js tells the website.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EXAM_RULES} from './examRules.js';
import {TRACKS, bankForSlug} from './examBank.js';

// The website promises this many questions per exam; every bank must keep that promise.
test('every track has the advertised number of questions', () => {
  for (const t of TRACKS) assert.equal(bankForSlug(t.slug).length, EXAM_RULES.questions, t.slug);
});

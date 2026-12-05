// Tests for training.js: every sellable product has a quiz with one right answer each, and Capital has none.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {passes, publicQuiz, quizOf, trainable} from './training.js';

test('every sellable product has a fair quiz', () => {
  assert.ok(trainable.length > 3);
  for (const {slug} of trainable) {
    const quiz = quizOf(slug);
    assert.ok(quiz.questions.length >= 3, slug);
    for (const q of quiz.questions) {
      assert.equal(new Set(q.options).size, q.options.length, `${slug}: options repeat`);
      assert.ok(q.options.length >= 2, slug);
    }
    assert.ok(
      passes(
        quiz,
        quiz.questions.map((q) => q.answer),
      ),
    );
    assert.ok(
      !passes(
        quiz,
        quiz.questions.map((q) => (q.answer + 1) % q.options.length),
      ),
    );
    assert.ok(publicQuiz(quiz).questions.every((q) => !('answer' in q)));
  }
  assert.equal(quizOf('capital'), null);
});

// Pirento One product quizzes, built from each product's own published highlights and caveat (no facts made up
// here): a member passes one before booking that product for a client. Answers stay on the server.
import {NO_COMMISSION, PRODUCTS} from '@pirento/shared';

const sellable = PRODUCTS.filter((p) => p.status === 'now' && !NO_COMMISSION.includes(p.slug) && p.highlights?.length);
export const trainable = sellable.map((p) => ({slug: p.slug, name: p.name}));

/** Moves the right answer to a different place in each question, the same way every time. */
const place = (right, wrong, k) => {
  const options = [...wrong];
  const at = k % (options.length + 1);
  options.splice(at, 0, right);
  return {options, answer: at};
};

/** The quiz for one product: which highlight is theirs, and what a client must hear before buying. */
export function quizOf(slug) {
  const i = sellable.findIndex((p) => p.slug === slug);
  if (i < 0) return null;
  const p = sellable[i];
  const others = [1, 2, 3].map((d) => sellable[(i + d) % sellable.length]).filter((o) => o.slug !== p.slug);
  const mine = new Set(p.highlights.map((h) => h.title));
  const questions = p.highlights.slice(0, 3).map((h, k) => {
    const wrong = others
      .map((o) => o.highlights[k % o.highlights.length].title)
      .filter((t) => !mine.has(t))
      .slice(0, 2);
    return {q: `Which of these is part of ${p.name}?`, ...place(h.title, wrong, k)};
  });
  const caveats = others.map((o) => o.caveat).filter((c) => c && c !== p.caveat);
  if (p.caveat && caveats.length >= 2) {
    questions.push({q: `What must a client hear before buying ${p.name}?`, ...place(p.caveat, caveats.slice(0, 2), 1)});
  }
  return {slug: p.slug, name: p.name, questions};
}

/** The quiz without its answers, for the browser. */
export const publicQuiz = (quiz) => ({...quiz, questions: quiz.questions.map(({q, options}) => ({q, options}))});

/** Whether every answer is right. */
export const passes = (quiz, answers) =>
  answers.length === quiz.questions.length && quiz.questions.every((q, k) => answers[k] === q.answer);

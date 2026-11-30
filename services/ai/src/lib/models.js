// Which Claude model runs each job, and what a model costs. Chat and judgement-heavy jobs stay on Claude Opus 5.5;
// short, well-defined jobs run on Claude Haiku 5.5, which costs a fraction. A superadmin can move any job between
// the two in admin → Pirento AI (Settings.models), so a job that loses quality goes back at once.
export const OPUS = 'claude-opus-5-5';
export const HAIKU = 'claude-haiku-5-5';
export const MODEL_CHOICES = {opus: OPUS, haiku: HAIKU};

/** Jobs that start on Haiku: one clear input, a small structured answer, easy to check. */
export const HAIKU_JOBS = ['shipAddress', 'triage', 'lessonAnswer', 'evalJudge'];

/** The model for a job: admin's choice, else the default above. */
export function modelFor(kind, overrides = {}) {
  const pick = overrides?.[kind];
  if (pick && MODEL_CHOICES[pick]) return MODEL_CHOICES[pick];
  return HAIKU_JOBS.includes(kind) ? HAIKU : OPUS;
}

/**
 * US dollars per million tokens (standard rates; Haiku 5.5 up to 100K input). Used only for the team's cost
 * estimate, so it is kept here, not read from Anthropic.
 */
export const PRICES = {
  [OPUS]: {in: 4, out: 20},
  [HAIKU]: {in: 0.1, out: 0.5},
};
export const USD_TO_INR = 85; // shortcut: a fixed rate for the estimate; read a live rate if finance needs exact rupees

/** Estimated cost in rupees for tokens on a model (batch runs pay half). */
export function costInr({model, tokensIn = 0, tokensOut = 0, batch = false}) {
  const p = PRICES[model] ?? PRICES[OPUS];
  const usd = (tokensIn * p.in + tokensOut * p.out) / 1_000_000;
  return usd * USD_TO_INR * (batch ? 0.5 : 1);
}

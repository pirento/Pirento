// Admin → Numbers, customers: monthly cohorts (who came back) and which products are bought together, counted from
// issued invoices only, so every sale on any product is in it and nothing is guessed.

import {indiaDay} from '@pirento/shared/server';

const monthOf = (d) => indiaDay(new Date(d)).slice(0, 7); // the India month, as the route's months are

/** Months from `a` (YYYY-MM) to `b`. */
const gap = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5));

/**
 * `buyers`: [{first: Date, months: ['YYYY-MM', …], products: ['legal', …]}], one per person.
 * Cohorts: per first-purchase month (the last `span`), how many started and how many bought again 1, 2 … months on.
 * Pairs: the product pairs most often bought by the same person, with how many people.
 */
export function customerNumbers(buyers, {now = new Date(), span = 6} = {}) {
  const current = monthOf(now);
  const cohorts = new Map();
  for (const b of buyers) {
    const start = monthOf(b.first);
    const age = gap(start, current);
    if (age >= span) continue;
    const row = cohorts.get(start) ?? {month: start, people: 0, back: Array(age).fill(0)};
    row.people++;
    for (const m of new Set(b.months)) {
      const k = gap(start, m);
      if (k >= 1 && k <= row.back.length) row.back[k - 1]++;
    }
    cohorts.set(start, row);
  }
  const pairs = new Map();
  let repeat = 0;
  for (const b of buyers) {
    if (new Set(b.months).size > 1) repeat++;
    const ps = [...new Set(b.products)].sort();
    for (let i = 0; i < ps.length; i++)
      for (let j = i + 1; j < ps.length; j++) {
        const key = `${ps[i]}+${ps[j]}`;
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
  }
  return {
    buyers: buyers.length,
    repeat, // bought in more than one month
    multiProduct: buyers.filter((b) => new Set(b.products).size > 1).length,
    cohorts: [...cohorts.values()].sort((a, b) => a.month.localeCompare(b.month)),
    pairs: [...pairs]
      .map(([key, people]) => ({products: key.split('+'), people}))
      .sort((a, b) => b.people - a.people)
      .slice(0, 10),
  };
}

// Background work every copy of a service runs on a timer. The work itself must claim what it does with a
// conditional update, a unique index or a `once` notice, since every copy runs it too.
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

/** Runs `job` every `ms`, first after `firstMs` (so a starting service is not busy at once); errors are logged. */
export function runEvery(name, ms, job, firstMs = MINUTE) {
  const run = () => Promise.resolve(job()).catch((err) => console.error(name, err.message));
  setTimeout(run, firstMs).unref();
  setInterval(run, ms).unref();
}

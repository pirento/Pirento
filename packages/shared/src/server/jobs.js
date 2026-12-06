// Background work every copy of a service runs on a timer. The work itself must claim what it does with a
// conditional update, a unique index or a `once` notice, since every copy runs it too.
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

// How each job last went in this copy, for admin → System (through each service's /internal/jobs).
const RUNS = new Map();
export const jobRuns = () => [...RUNS.entries()].map(([name, r]) => ({name, ...r}));

/** Runs `job` every `ms`, first after `firstMs` (so a starting service is not busy at once); errors are logged. */
export function runEvery(name, ms, job, firstMs = MINUTE) {
  RUNS.set(name, {everyMs: ms, runs: 0, failures: 0, lastAt: null, lastMs: null, lastError: null});
  const run = async () => {
    const r = RUNS.get(name);
    const start = Date.now();
    try {
      await job();
      r.lastError = null;
    } catch (err) {
      console.error(name, err.message);
      r.failures++;
      r.lastError = String(err.message).slice(0, 200);
    }
    r.runs++;
    r.lastAt = new Date(start).toISOString();
    r.lastMs = Date.now() - start;
  };
  setTimeout(run, firstMs).unref();
  setInterval(run, ms).unref();
}

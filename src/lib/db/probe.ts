/**
 * Storage probe (T03). Answers one question for the shell: can this browser
 * open an IndexedDB database right now? It opens and deletes a throwaway
 * database with a unique name and never touches the app database. It lives in
 * `@/lib/db` because only that folder may touch IndexedDB (TRD-04).
 *
 * v0.3.1 (M-1): a cold first open on a loaded machine can take longer than a
 * few seconds even though storage works. An answer that never comes is not an
 * answer of "blocked", so the probe is patient: it starts another throwaway
 * open every `PROBE_ATTEMPT_MS` without giving up on the earlier ones, and
 * says "blocked" only when nothing has opened after `PROBE_ATTEMPTS` of them.
 * Any open that succeeds, early or late, means storage works. A clear refusal
 * (no IndexedDB, an error, a blocked open) still answers false at once, so a
 * genuinely blocked browser gets its explanation quickly.
 */

/** How long each attempt gets before another one is started alongside it. */
export const PROBE_ATTEMPT_MS = 5000;
/** How many attempts are made. The last one gets a full window as well. */
export const PROBE_ATTEMPTS = 3;

export async function probeStorage(): Promise<boolean> {
  if (typeof indexedDB === "undefined" || indexedDB === null) return false;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    let started = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      resolve(ok);
    };

    const attempt = () => {
      started += 1;
      const name = `candlelab-probe-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2)}`;
      try {
        const request = indexedDB.open(name, 1);

        request.onerror = () => finish(false);
        request.onblocked = () => finish(false);
        request.onsuccess = () => {
          request.result.close();
          try {
            const cleanup = indexedDB.deleteDatabase(name);
            cleanup.onsuccess = () => finish(true);
            // The database opened, so storage works. A failed cleanup only
            // leaves an empty throwaway database behind.
            cleanup.onerror = () => finish(true);
            cleanup.onblocked = () => finish(true);
          } catch {
            finish(true);
          }
        };
      } catch {
        finish(false);
      }
    };

    const wait = () => {
      timer = setTimeout(() => {
        if (settled) return;
        if (started < PROBE_ATTEMPTS) {
          attempt();
          if (!settled) wait();
        } else {
          finish(false);
        }
      }, PROBE_ATTEMPT_MS);
    };

    attempt();
    if (!settled) wait();
  });
}

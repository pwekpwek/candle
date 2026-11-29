import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PROBE_ATTEMPTS,
  PROBE_ATTEMPT_MS,
  probeStorage,
} from "@/lib/db/probe";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("probeStorage", () => {
  it("resolves true when IndexedDB works", async () => {
    await expect(probeStorage()).resolves.toBe(true);
  });

  it("leaves no throwaway database behind", async () => {
    await probeStorage();
    const dbs = await indexedDB.databases();
    expect(
      dbs.filter((d) => d.name?.startsWith("candlelab-probe")),
    ).toHaveLength(0);
  });

  it("resolves false when indexedDB is missing", async () => {
    vi.stubGlobal("indexedDB", undefined);
    await expect(probeStorage()).resolves.toBe(false);
  });

  it("resolves false when open throws", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        throw new DOMException("denied", "SecurityError");
      },
    });
    await expect(probeStorage()).resolves.toBe(false);
  });

  it("resolves false when the open request errors", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        const request: { onerror?: () => void } = {};
        queueMicrotask(() => request.onerror?.());
        return request;
      },
    });
    await expect(probeStorage()).resolves.toBe(false);
  });

  it("resolves false when the open request is blocked", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        const request: { onblocked?: () => void } = {};
        queueMicrotask(() => request.onblocked?.());
        return request;
      },
    });
    await expect(probeStorage()).resolves.toBe(false);
  });

  it("resolves false when the open request never answers, after every attempt", async () => {
    vi.useFakeTimers();
    const open = vi.fn(() => ({}));
    vi.stubGlobal("indexedDB", { open });
    let answer: boolean | undefined;
    const result = probeStorage().then((ok) => (answer = ok));

    // Not an answer yet after the old 3 s limit, nor after the second attempt.
    await vi.advanceTimersByTimeAsync(3500);
    expect(answer).toBeUndefined();
    await vi.advanceTimersByTimeAsync(PROBE_ATTEMPT_MS * (PROBE_ATTEMPTS - 1));
    expect(answer).toBeUndefined();

    await vi.advanceTimersByTimeAsync(PROBE_ATTEMPT_MS);
    await expect(result).resolves.toBe(false);
    expect(open).toHaveBeenCalledTimes(PROBE_ATTEMPTS);
  });

  describe("a slow first open (M-1)", () => {
    /** An IndexedDB whose first open answers only after `delayMs`. */
    function slowIndexedDb(delayMs: number) {
      const deleted: string[] = [];
      let opens = 0;
      const fake = {
        open: () => {
          opens += 1;
          const request: {
            onsuccess?: () => void;
            result?: { close: () => void };
          } = {};
          // Only the first open is slow; a later one would answer quickly.
          setTimeout(
            () => {
              request.result = { close: () => {} };
              request.onsuccess?.();
            },
            opens === 1 ? delayMs : 10,
          );
          return request;
        },
        deleteDatabase: (name: string) => {
          deleted.push(name);
          const request: { onsuccess?: () => void } = {};
          queueMicrotask(() => request.onsuccess?.());
          return request;
        },
      };
      return { fake, deleted, opens: () => opens };
    }

    it("still says storage works when the first open takes longer than 3 s", async () => {
      vi.useFakeTimers();
      const { fake, deleted } = slowIndexedDb(4500);
      vi.stubGlobal("indexedDB", fake);
      const result = probeStorage();
      await vi.advanceTimersByTimeAsync(4600);
      await expect(result).resolves.toBe(true);
      expect(deleted).toHaveLength(1);
    });

    it("still says storage works when the first open takes longer than one attempt window", async () => {
      vi.useFakeTimers();
      // The first open answers at 7 s, after a second attempt has started
      // and answered at 5.01 s.
      const { fake } = slowIndexedDb(7000);
      vi.stubGlobal("indexedDB", fake);
      const result = probeStorage();
      await vi.advanceTimersByTimeAsync(PROBE_ATTEMPT_MS + 100);
      await expect(result).resolves.toBe(true);
    });

    it("counts a late success from the first open when later attempts hang", async () => {
      vi.useFakeTimers();
      let opens = 0;
      const requests: Array<{
        onsuccess?: () => void;
        result?: { close: () => void };
      }> = [];
      vi.stubGlobal("indexedDB", {
        open: () => {
          opens += 1;
          const request: {
            onsuccess?: () => void;
            result?: { close: () => void };
          } = {};
          requests.push(request);
          return request;
        },
        deleteDatabase: () => {
          const request: { onsuccess?: () => void } = {};
          queueMicrotask(() => request.onsuccess?.());
          return request;
        },
      });
      const result = probeStorage();
      await vi.advanceTimersByTimeAsync(PROBE_ATTEMPT_MS * 2 + 100);
      expect(opens).toBe(3);
      requests[0].result = { close: () => {} };
      requests[0].onsuccess?.();
      await expect(result).resolves.toBe(true);
    });

    it("still answers false at once when the browser refuses, with no waiting", async () => {
      vi.useFakeTimers();
      vi.stubGlobal("indexedDB", {
        open: () => {
          const request: { onerror?: () => void } = {};
          queueMicrotask(() => request.onerror?.());
          return request;
        },
      });
      const result = probeStorage();
      await vi.advanceTimersByTimeAsync(0);
      await expect(result).resolves.toBe(false);
    });
  });
});

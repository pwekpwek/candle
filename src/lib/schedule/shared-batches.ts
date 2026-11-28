/**
 * v0.3 traceability, L-1: planned production entries that name the same batch.
 *
 * The app's own writes link an entry to a batch only when that batch is made
 * from it, so a batch normally has at most one entry. Older data, or a restore
 * that combines two devices' entries, can still hold two or more entries that
 * name one batch. Nothing changes them automatically: the Schedule page and the
 * restore preview flag them, and the maker chooses which entry keeps the batch.
 * Pure.
 */
export type EntryBatchLink = { id: string; batchId: string | null };

/** Batch id → the ids of every entry naming it, only for batches named by two or more entries. Ids keep input order. */
export function entriesSharingBatch(entries: readonly EntryBatchLink[]): Map<string, string[]> {
  const byBatch = new Map<string, string[]>();
  for (const entry of entries) {
    if (entry.batchId === null) continue;
    const list = byBatch.get(entry.batchId) ?? [];
    list.push(entry.id);
    byBatch.set(entry.batchId, list);
  }
  for (const [batchId, ids] of byBatch) if (ids.length < 2) byBatch.delete(batchId);
  return byBatch;
}

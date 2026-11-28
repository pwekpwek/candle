import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { applyRestore, exportBackup, readDeviceData } from "@/lib/backup";
import { DataError } from "@/lib/db";
import { entriesSharingBatch } from "@/lib/schedule";
import type { ProductionPlan } from "@/lib/types";
import { blankDevice, exportChecked, newDevice, planFor } from "../backup/apply-harness";
import { counterOf, id, newFormulaRequest, we5Input } from "./harness";

/**
 * v0.3 traceability, L-1: two planned production entries naming the same batch.
 * The app's writes never create one; older data or a restore can hold one, and
 * nothing changes it automatically. The Schedule page flags it
 * (`sharesBatchWith`), the restore preview counts it (`entryChecks`), and the
 * maker resolves it with `releaseBatch`. Generated data only.
 */

const NOW = () => "2026-11-29T10:00:00.000Z";

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(DataError);
    return (error as DataError).code;
  }
  return "no error";
}

/** A device with entry A that made batch B, plus entry C written straight into the store naming B too (older data). */
async function deviceWithSharedBatch() {
  const device = await newDevice();
  const { version } = await device.layer.versions.save(newFormulaRequest(we5Input(device.lib)));
  const a = (await device.layer.productionPlans.create({ planId: id(), versionId: version.id, plannedOn: "2026-11-09", label: "Entry A" })).plan;
  const { batch } = await device.layer.batches.create({
    batchId: id(),
    versionId: version.id,
    productionPlanId: a.id,
    producedOn: "2026-11-10",
    entries: [],
  });
  const c: ProductionPlan = {
    id: id(),
    formulaId: version.formulaId,
    versionId: version.id,
    plannedOn: "2026-11-11",
    label: "Entry C",
    batchId: batch.id,
    createdAt: "2026-11-11T08:00:00.000Z",
    updatedAt: "2026-11-11T08:00:00.000Z",
  };
  await device.db.productionPlans.put(c);
  const open = (await device.layer.productionPlans.create({ planId: id(), versionId: version.id, plannedOn: "2026-11-12" })).plan;
  return { device, version, batch, a: (await device.db.productionPlans.get(a.id))!, c, open };
}

describe("entriesSharingBatch", () => {
  it("lists only batches named by two or more entries, ids in input order", () => {
    const map = entriesSharingBatch([
      { id: "e1", batchId: "b1" },
      { id: "e2", batchId: null },
      { id: "e3", batchId: "b2" },
      { id: "e4", batchId: "b1" },
      { id: "e5", batchId: "b1" },
    ]);
    expect([...map.entries()]).toEqual([["b1", ["e1", "e4", "e5"]]]);
    expect(entriesSharingBatch([]).size).toBe(0);
  });
});

describe("L-1 on the device", () => {
  it("flags both entries in the list, the schedule and get, and only them", async () => {
    const { device, a, c, open } = await deviceWithSharedBatch();
    const list = await device.layer.productionPlans.list();
    const by = new Map(list.map((item) => [item.plan.id, item.sharesBatchWith]));
    expect(by.get(a.id)).toEqual([c.id]);
    expect(by.get(c.id)).toEqual([a.id]);
    expect(by.get(open.id)).toEqual([]);
    const schedule = await device.layer.schedule.read();
    expect(schedule.production.find((item) => item.plan.id === c.id)?.sharesBatchWith).toEqual([a.id]);
    // get() sees the other entry even though it reads only one.
    expect((await device.layer.productionPlans.get(a.id))?.sharesBatchWith).toEqual([c.id]);
  });

  it("an ordinary entry and its batch are not flagged", async () => {
    const device = await newDevice();
    const { version } = await device.layer.versions.save(newFormulaRequest(we5Input(device.lib)));
    const a = (await device.layer.productionPlans.create({ planId: id(), versionId: version.id, plannedOn: "2026-11-09" })).plan;
    await device.layer.batches.create({ batchId: id(), versionId: version.id, productionPlanId: a.id, producedOn: "2026-11-10", entries: [] });
    expect((await device.layer.productionPlans.get(a.id))?.sharesBatchWith).toEqual([]);
  });

  it("releaseBatch reopens the chosen entry, leaves the batch and the other entry alone, and is refused when no other entry names the batch", async () => {
    const { device, batch, a, c, open } = await deviceWithSharedBatch();
    const batchBefore = await device.db.batches.get(batch.id);
    const before = await counterOf(device.layer);
    const released = await device.layer.productionPlans.releaseBatch(c.id);
    expect(released).toMatchObject({ id: c.id, batchId: null, label: "Entry C", plannedOn: "2026-11-11", createdAt: c.createdAt });
    expect(released.updatedAt).not.toBe(c.updatedAt);
    expect(await counterOf(device.layer)).toBe(before + 1);
    expect(await device.db.productionPlans.get(a.id)).toEqual(a);
    expect(await device.db.batches.get(batch.id)).toEqual(batchBefore);
    expect((await device.layer.productionPlans.get(a.id))?.sharesBatchWith).toEqual([]);

    // A is now the batch's only entry: releasing it would leave the batch without one.
    expect(await code(device.layer.productionPlans.releaseBatch(a.id))).toBe("invalid");
    expect(await code(device.layer.productionPlans.releaseBatch(open.id))).toBe("invalid");
    expect(await code(device.layer.productionPlans.releaseBatch(id()))).toBe("not-found");
    expect(await device.db.productionPlans.get(a.id)).toEqual(a);
  });

  it("the app's writes cannot create a shared batch", async () => {
    const { device, version, a, open } = await deviceWithSharedBatch();
    // An entry that already has a batch cannot make another.
    expect(
      await code(device.layer.batches.create({ batchId: id(), versionId: version.id, productionPlanId: a.id, producedOn: "2026-11-13", entries: [] })),
    ).toBe("invalid");
    // Damaged data: an entry already points at the id of a batch about to be made.
    const ghost = id();
    await device.db.productionPlans.update(open.id, { batchId: null });
    const stale: ProductionPlan = { ...open, id: id(), batchId: ghost };
    await device.db.productionPlans.put(stale);
    expect(
      await code(device.layer.batches.create({ batchId: ghost, versionId: version.id, productionPlanId: open.id, producedOn: "2026-11-13", entries: [] })),
    ).toBe("invalid");
    expect(await device.db.batches.get(ghost)).toBeUndefined();
    expect((await device.db.productionPlans.get(open.id))?.batchId).toBeNull();
    // Editing an entry never changes its batch link.
    const edited = await device.layer.productionPlans.update(a.id, { plannedOn: "2026-11-08", label: "Renamed" });
    expect(edited.batchId).toBe(a.batchId);
  });
});

describe("L-1 in the restore preview", () => {
  it("counts a shared batch the file holds, never refuses it, and restores the entries unchanged (Replace)", async () => {
    const { device } = await deviceWithSharedBatch();
    const target = blankDevice(device.lib);
    const { envelope } = await exportChecked(device.db, target.db);
    const plan = await planFor(target.db, envelope, "replace");
    expect(plan.entryChecks).toEqual({ sharedBatches: 1 });
    expect(plan.problems).toEqual([]);
    const safetyBackup = await exportBackup(target.db, { now: NOW });
    const applied = await applyRestore(target.db, plan, { safetyBackup, now: NOW });
    expect(applied, JSON.stringify(applied)).toMatchObject({ ok: true });
    expect((await readDeviceData(target.db)).productionPlans).toEqual(envelope.data.productionPlans);
  });

  it("counts a shared batch a merge would leave, and is zero for an ordinary round trip", async () => {
    const source = await newDevice();
    const { version } = await source.layer.versions.save(newFormulaRequest(we5Input(source.lib)));
    const a = (await source.layer.productionPlans.create({ planId: id(), versionId: version.id, plannedOn: "2026-11-09" })).plan;
    const { batch } = await source.layer.batches.create({ batchId: id(), versionId: version.id, productionPlanId: a.id, producedOn: "2026-11-10", entries: [] });
    const target = blankDevice(source.lib);
    const first = await exportChecked(source.db, target.db);
    for (const mode of ["merge", "replace"] as const) {
      expect((await planFor(target.db, first.envelope, mode)).entryChecks).toEqual({ sharedBatches: 0 });
    }
    expect((await applyRestore(target.db, await planFor(target.db, first.envelope), { now: NOW })).ok).toBe(true);

    // The source then gets a second entry naming the batch (older data); a merge brings it in.
    await source.db.productionPlans.put({ ...a, id: id(), plannedOn: "2026-11-11", batchId: batch.id });
    const second = await exportChecked(source.db, target.db, "2026-11-17T09:00:00.000Z");
    const plan = await planFor(target.db, second.envelope, "merge", "keepDevice");
    expect(plan.entryChecks).toEqual({ sharedBatches: 1 });
    expect(plan.problems).toEqual([]);
    expect((await applyRestore(target.db, plan, { now: NOW })).ok).toBe(true);
    expect((await readDeviceData(target.db)).productionPlans.filter((p) => p.batchId === batch.id)).toHaveLength(2);
  });
});

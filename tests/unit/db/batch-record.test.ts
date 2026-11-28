import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { assembleBatchRecord } from "@/lib/db/batch-record";
import { counterOf, id, makeLibrary, newFormulaRequest, revisionRequest, setup, we5Input } from "./harness";

/** v0.3 traceability: the batch record read model. Generated data and made-up names only. */

/** A generated "JPEG" (FF D8 FF marker and patterned bytes). Not a real photo. */
function fakeJpeg(size = 64, seed = 1): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  for (let i = 4; i < size; i++) bytes[i] = (i * 7 + seed * 13) % 256;
  return bytes;
}

/**
 * A full record: formula with two versions, a supplier and lots, an original
 * batch (v1) with lots, candle counts, a cure plan, a planned entry, two burn
 * tests with photos, an investigation with a photo, a hypothesis and an
 * experiment on a follow-up batch (v2) with its own burn test, and two cost
 * sheets on the original batch plus a version sheet.
 */
async function world() {
  const ctx = setup();
  const lib = await makeLibrary(ctx.layer);
  const first = await ctx.layer.versions.save(newFormulaRequest(we5Input(lib)));
  const second = await ctx.layer.versions.save(
    revisionRequest(first.formula.id, first.version.id, we5Input(lib, { fragranceBp: 700, changeNote: "less oil" })),
  );
  const v1 = first.version;
  const waxComponent = v1.inputs.waxes[0]!.componentId;
  const oilComponent = v1.inputs.oils[0]!.componentId;
  const supplier = await ctx.layer.suppliers.create({ name: "Example Wax Co" });
  const waxLot = await ctx.layer.materialLots.create({
    materialId: lib.waxId,
    supplierId: supplier.id,
    code: "WAX-TR-01",
    receivedOn: "2026-11-01",
    purchase: { paidCentavos: 435_000, quantity: 20_000_000 },
  });
  const wickLot = await ctx.layer.materialLots.create({ materialId: lib.wickId, supplierId: null, code: "WICK-TR-01" });

  const plan = await ctx.layer.productionPlans.create({ planId: id(), versionId: v1.id, plannedOn: "2026-11-09", label: "Plan A" });
  const { batch: original } = await ctx.layer.batches.create({
    batchId: id(),
    versionId: v1.id,
    productionPlanId: plan.plan.id,
    producedOn: "2026-11-10",
    label: "TR-A",
    entries: [{ componentId: waxComponent, actualMg: 1_000_500 }],
    lots: [
      { part: "wick", lotId: wickLot.id },
      { part: "row", componentId: waxComponent, lotId: waxLot.id },
    ],
    candlesMade: 6,
    sellable: 5,
  });
  await ctx.layer.curePlans.save(original.id, [
    { kind: "cureEnd", offsetDays: 14 },
    { kind: "burnTest", offsetDays: 3, label: "First burn" },
  ]);
  const { batch: followUp } = await ctx.layer.batches.create({
    batchId: id(),
    versionId: second.version.id,
    producedOn: "2026-11-20",
    label: "TR-B",
    entries: [],
  });

  const session = async (batchId: string, testedOn: string, label: string) =>
    (
      await ctx.layer.burnSessions.create({
        sessionId: id(),
        batchId,
        testedOn,
        label,
        milestoneId: null,
        candles: [{ label: "A", wick: { text: "CD-10" }, burns: [{ durationMin: 120, meltPoolDiameterMm: 55 }] }],
      })
    ).session;
  // Created out of date order: the record lists them by test date.
  const later = await session(original.id, "2026-11-16", "Second burn");
  const earlier = await session(original.id, "2026-11-13", "First burn");
  const followUpSession = await session(followUp.id, "2026-11-24", "Follow-up burn");
  const photoA = (await ctx.layer.burnPhotos.add({ photoId: id(), sessionId: earlier.id, bytes: fakeJpeg(64, 1), width: 4, height: 3, caption: "Top" })).photo;
  const photoB = (await ctx.layer.burnPhotos.add({ photoId: id(), sessionId: earlier.id, bytes: fakeJpeg(80, 2), width: 4, height: 3 })).photo;

  const { investigation } = await ctx.layer.investigations.create({
    investigationId: id(),
    batchId: original.id,
    observedOn: "2026-11-17",
    title: "Tunnel after second burn",
    issues: ["tunneling"],
    checks: [{ itemId: "tunneling.wick-size", issue: "tunneling", label: "Wick size", checked: true }],
    hypotheses: [{ text: "The wick is small for the tin.", status: "testing" }],
  });
  const investigationPhoto = (
    await ctx.layer.investigationPhotos.add({ photoId: id(), investigationId: investigation.id, bytes: fakeJpeg(72, 3), width: 4, height: 4 })
  ).photo;
  const hypothesis = investigation.hypotheses[0]!;
  const { experiment } = await ctx.layer.correctiveExperiments.create({
    experimentId: id(),
    investigationId: investigation.id,
    hypothesisId: hypothesis.id,
    followUpBatchId: followUp.id,
    burnSessionIds: [followUpSession.id],
    change: "Next wick size up",
  });

  const sheetOld = (await ctx.layer.costSheets.create({ sheetId: id(), basis: { kind: "batch", batchId: original.id } })).sheet;
  const sheetNew = (await ctx.layer.costSheets.create({ sheetId: id(), basis: { kind: "batch", batchId: original.id } })).sheet;
  const versionSheet = (await ctx.layer.costSheets.create({ sheetId: id(), basis: { kind: "version", versionId: v1.id }, candlesMade: 6 })).sheet;

  return {
    ...ctx,
    lib,
    first,
    second,
    supplier,
    waxLot,
    wickLot,
    plan: plan.plan,
    original,
    followUp,
    earlier,
    later,
    followUpSession,
    photoA,
    photoB,
    investigation,
    investigationPhoto,
    hypothesis,
    experiment,
    sheetOld,
    sheetNew,
    versionSheet,
    waxComponent,
    oilComponent,
  };
}

describe("batchRecord.read", () => {
  it("gathers the exact version, weights, lots, cure plan, entry, burn tests, investigations, experiments and cost sheets", async () => {
    const w = await world();
    const record = await w.layer.batchRecord.read(w.original.id);
    expect(record).toBeDefined();
    const r = record!;

    expect(r.batch).toEqual(w.original);
    expect(r.formula.id).toBe(w.first.formula.id);
    expect(r.version).toEqual(w.first.version);

    // Components in the version's order: wax, three oils, wick, vessel.
    expect(r.components.map((c) => c.slot)).toEqual([
      `row:${w.waxComponent}`,
      ...w.first.version.inputs.oils.map((o) => `row:${o.componentId}`),
      "wick",
      "vessel",
    ]);
    expect(r.components.map((c) => c.kind)).toEqual(["wax", "fragranceOil", "fragranceOil", "fragranceOil", "wick", "vessel"]);
    const wax = r.components[0]!;
    expect(wax).toMatchObject({ name: "Soy wax", plannedMg: 1_000_000, measuredMg: 1_000_500, componentId: w.waxComponent });
    expect(wax.lot?.link).toMatchObject({ lotId: w.waxLot.id, lotCode: "WAX-TR-01", supplierName: "Example Wax Co" });
    expect(wax.lot?.lot?.purchase).toEqual({ paidCentavos: 435_000, quantity: 20_000_000 });
    expect(wax.lot?.supplier?.id).toBe(w.supplier.id);
    expect(wax.lot?.codeNow).toBeUndefined();
    expect(wax.lot?.supplierNow).toBeUndefined();
    expect(wax.nameNow).toBeUndefined();
    expect(r.components[1]).toMatchObject({ plannedMg: 40_000, measuredMg: null, lot: null });
    expect(r.components[4]).toMatchObject({ name: "Wick A", plannedMg: null, measuredMg: null });
    expect(r.components[4]!.lot?.link.lotCode).toBe("WICK-TR-01");
    expect(r.components[5]).toMatchObject({ name: "Tin 180", lot: null });
    expect(r.strayLots).toEqual([]);

    expect(r.curePlan?.milestones).toHaveLength(2);
    expect(r.plannedEntries.map((p) => p.id)).toEqual([w.plan.id]);

    // Burn tests by test date, photos oldest first with their bytes.
    expect(r.burnTests.map((t) => t.session.id)).toEqual([w.earlier.id, w.later.id]);
    expect(r.burnTests[0]!.photos.map((p) => p.id)).toEqual([w.photoA.id, w.photoB.id]);
    expect(Array.from(r.burnTests[0]!.photos[0]!.bytes)).toEqual(Array.from(fakeJpeg(64, 1)));
    expect(r.burnTests[1]!.photos).toEqual([]);

    // Investigation with its photo, hypothesis (kept apart from observations) and experiment.
    expect(r.investigations).toHaveLength(1);
    const inv = r.investigations[0]!;
    expect(inv.investigation.issues).toEqual(["tunneling"]);
    expect(inv.investigation.hypotheses[0]).toMatchObject({ text: "The wick is small for the tin.", status: "testing" });
    expect(inv.photos.map((p) => p.id)).toEqual([w.investigationPhoto.id]);
    expect(inv.experiments).toHaveLength(1);
    expect(inv.experiments[0]!.experiment.id).toBe(w.experiment.id);
    expect(inv.experiments[0]!.hypothesis?.id).toBe(w.hypothesis.id);
    expect(inv.experiments[0]!.followUpBatch?.id).toBe(w.followUp.id);
    expect(inv.experiments[0]!.burnTests.map((s) => s.id)).toEqual([w.followUpSession.id]);
    expect(r.followUpOf).toEqual([]);

    // Batch cost sheets only, most recently made first; the version sheet is left out.
    expect(r.costSheets.map((s) => s.id)).toEqual([w.sheetNew.id, w.sheetOld.id]);
  });

  it("the follow-up batch's record names the experiment and the investigated batch", async () => {
    const w = await world();
    const r = (await w.layer.batchRecord.read(w.followUp.id))!;
    expect(r.version.id).toBe(w.second.version.id);
    expect(r.burnTests.map((t) => t.session.id)).toEqual([w.followUpSession.id]);
    expect(r.investigations).toEqual([]);
    expect(r.followUpOf).toHaveLength(1);
    expect(r.followUpOf[0]!.experiment.id).toBe(w.experiment.id);
    expect(r.followUpOf[0]!.investigation?.id).toBe(w.investigation.id);
    expect(r.followUpOf[0]!.hypothesis?.text).toBe("The wick is small for the tin.");
    expect(r.followUpOf[0]!.batch?.id).toBe(w.original.id);
    expect(r.costSheets).toEqual([]);
    expect(r.curePlan).toBeNull();
    expect(r.plannedEntries).toEqual([]);
  });

  it("keeps recorded snapshots and gives current values only as 'now reads as' hints", async () => {
    const w = await world();
    const sheetBefore = (await w.layer.batchRecord.read(w.original.id))!.costSheets;
    const other = await w.layer.suppliers.create({ name: "Other Example Co" });
    await w.layer.materialLots.update(w.waxLot.id, {
      materialId: w.lib.waxId,
      supplierId: other.id,
      code: "WAX-TR-01-RELABELLED",
      purchase: { paidCentavos: 999_900, quantity: 20_000_000 },
    });
    await w.layer.materialLots.update(w.wickLot.id, { materialId: w.lib.wickId, supplierId: null, code: "WICK-TR-01" });
    await w.layer.materials.update(w.lib.waxId, { type: "wax", name: "Soy wax (renamed)", defaultPriceCentavos: 50_000 });

    const r = (await w.layer.batchRecord.read(w.original.id))!;
    const wax = r.components[0]!;
    // As recorded.
    expect(wax.name).toBe("Soy wax");
    expect(wax.lot?.link).toMatchObject({ lotCode: "WAX-TR-01", supplierName: "Example Wax Co", supplierId: w.supplier.id });
    // Hints, only where something differs.
    expect(wax.nameNow).toEqual({ now: "Soy wax (renamed)" });
    expect(wax.lot?.codeNow).toEqual({ now: "WAX-TR-01-RELABELLED" });
    expect(wax.lot?.supplierNow).toEqual({ now: "Other Example Co" });
    const wick = r.components[4]!;
    expect(wick.lot?.codeNow).toBeUndefined();
    expect(wick.lot?.supplierNow).toBeUndefined();
    // Cost sheets are snapshots: unchanged by the price and lot edits.
    expect(r.costSheets).toEqual(sheetBefore);

    // A lot that now has no supplier reads "now: null".
    await w.layer.materialLots.update(w.waxLot.id, { materialId: w.lib.waxId, supplierId: null, code: "WAX-TR-01" });
    const again = (await w.layer.batchRecord.read(w.original.id))!.components[0]!;
    expect(again.lot?.codeNow).toBeUndefined();
    expect(again.lot?.supplierNow).toEqual({ now: null });
  });

  it("writes nothing: the change counter and every store stay the same", async () => {
    const w = await world();
    const before = await counterOf(w.layer);
    const batchesBefore = await w.db.batches.toArray();
    const sheetsBefore = await w.db.costSheets.toArray();
    await w.layer.batchRecord.read(w.original.id);
    await w.layer.batchRecord.read(w.followUp.id);
    expect(await counterOf(w.layer)).toBe(before);
    expect(await w.db.batches.toArray()).toEqual(batchesBefore);
    expect(await w.db.costSheets.toArray()).toEqual(sheetsBefore);
  });

  it("returns undefined for a missing batch or a batch whose version is missing (damaged data)", async () => {
    const w = await world();
    expect(await w.layer.batchRecord.read(id())).toBeUndefined();
    await w.db.formulaVersions.delete(w.second.version.id);
    expect(await w.layer.batchRecord.read(w.followUp.id)).toBeUndefined();
  });

  it("a batch with nothing linked reads as an empty record", async () => {
    const ctx = setup();
    const lib = await makeLibrary(ctx.layer);
    const { version } = await ctx.layer.versions.save(newFormulaRequest(we5Input(lib)));
    const { batch } = await ctx.layer.batches.create({ batchId: id(), versionId: version.id, producedOn: "2026-11-10", entries: [] });
    const r = (await ctx.layer.batchRecord.read(batch.id))!;
    expect(r.components.every((c) => c.lot === null && c.measuredMg === null)).toBe(true);
    expect(r).toMatchObject({ curePlan: null, plannedEntries: [], burnTests: [], investigations: [], followUpOf: [], costSheets: [], strayLots: [] });
  });
});

describe("assembleBatchRecord (damaged data)", () => {
  it("marks a missing lot and material as 'now: null', keeps a lot for a component not in the version apart, and skips missing links", async () => {
    const w = await world();
    const r = (await w.layer.batchRecord.read(w.original.id))!;
    const strayLink = { part: "row" as const, componentId: "not-in-version", lotId: "gone", lotCode: "GONE-1", supplierId: null };
    const assembled = assembleBatchRecord({
      batch: { ...r.batch, lots: [...(r.batch.lots ?? []), strayLink] },
      formula: r.formula,
      version: r.version,
      materials: [], // every material missing
      lots: [], // every lot missing
      suppliers: [],
      curePlan: null,
      plannedEntries: [],
      burnSessions: [],
      burnPhotos: [],
      investigations: [w.investigation],
      investigationPhotos: [],
      experiments: [w.experiment],
      followUpBatches: [], // follow-up batch missing
      experimentSessions: [], // listed burn test missing
      incomingExperiments: [],
      incomingInvestigations: [],
      incomingBatches: [],
      costSheets: [],
    });
    expect(assembled.components.every((c) => c.nameNow?.now === null)).toBe(true);
    expect(assembled.components[0]!.name).toBe("Soy wax");
    expect(assembled.components[0]!.lot).toMatchObject({ lot: null, supplier: null, codeNow: { now: null } });
    expect(assembled.components[0]!.lot?.link.lotCode).toBe("WAX-TR-01");
    expect(assembled.strayLots.map((l) => l.link.lotCode)).toEqual(["GONE-1"]);
    const exp = assembled.investigations[0]!.experiments[0]!;
    expect(exp.followUpBatch).toBeNull();
    expect(exp.burnTests).toEqual([]);
    expect(exp.hypothesis?.id).toBe(w.hypothesis.id);
  });
});

describe("batchTrace.read summary fields (v0.3 traceability)", () => {
  it("counts investigations and picks the most recently made batch cost sheet", async () => {
    const w = await world();
    const data = await w.layer.batchTrace.read();
    const original = data.items.find((i) => i.batch.id === w.original.id)!;
    const followUp = data.items.find((i) => i.batch.id === w.followUp.id)!;
    expect(original.investigationCount).toBe(1);
    expect(original.latestCostSheet?.id).toBe(w.sheetNew.id);
    expect(followUp.investigationCount).toBe(0);
    expect(followUp.latestCostSheet).toBeNull();
    // Deleting the newest sheet makes the older one the latest.
    await w.layer.costSheets.delete(w.sheetNew.id);
    const after = (await w.layer.batchTrace.read()).items.find((i) => i.batch.id === w.original.id)!;
    expect(after.latestCostSheet?.id).toBe(w.sheetOld.id);
  });
});

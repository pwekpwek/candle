import { batchLotSlot } from "@/lib/schemas/lots";
import type {
  Batch,
  BatchLot,
  BurnPhoto,
  BurnSession,
  CorrectiveExperiment,
  CostSheet,
  CurePlan,
  Formula,
  FormulaVersion,
  Investigation,
  InvestigationPhoto,
  Material,
  MaterialLot,
  MaterialType,
  ProductionPlan,
  Supplier,
} from "@/lib/types";
import type {
  BatchRecord,
  BatchRecordComponent,
  BatchRecordExperiment,
  BatchRecordLot,
  BatchRecordRepo,
  CandleDatabase,
} from "./contract";
import { experimentOrder } from "./corrective-experiments";
import { guard } from "./errors";
import { productionPlanOrder } from "./production-plans";

/**
 * Everything the read gathers for one batch, before it is put together. Kept
 * apart from Dexie so `assembleBatchRecord` can be tested on plain records.
 */
export type BatchRecordSources = {
  batch: Batch;
  formula: Formula;
  version: FormulaVersion;
  /** Materials the version's components name (missing ones left out). */
  materials: Material[];
  /** Lots the batch links (missing ones left out). */
  lots: MaterialLot[];
  /** Suppliers those lots name now (missing ones left out). */
  suppliers: Supplier[];
  curePlan: CurePlan | null;
  plannedEntries: ProductionPlan[];
  burnSessions: BurnSession[];
  burnPhotos: BurnPhoto[];
  investigations: Investigation[];
  investigationPhotos: InvestigationPhoto[];
  /** Experiments of this batch's investigations. */
  experiments: CorrectiveExperiment[];
  /** Their follow-up batches (missing ones left out). */
  followUpBatches: Batch[];
  /** Burn tests those experiments list (missing ones left out). */
  experimentSessions: BurnSession[];
  /** Experiments elsewhere whose follow-up batch is this batch. */
  incomingExperiments: CorrectiveExperiment[];
  /** Their investigations (missing ones left out). */
  incomingInvestigations: Investigation[];
  /** Their investigated batches (missing ones left out). */
  incomingBatches: Batch[];
  costSheets: CostSheet[];
};

/** Oldest first, then oldest created, then id. */
function byDateAscending<T extends { createdAt: string; id: string }>(dateOf: (item: T) => string) {
  return (a: T, b: T) =>
    dateOf(a).localeCompare(dateOf(b)) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

const sessionAscending = byDateAscending<BurnSession>((s) => s.testedOn);
const investigationAscending = byDateAscending<Investigation>((i) => i.observedOn);

function photoOrder(a: { createdAt: string; id: string }, b: { createdAt: string; id: string }): number {
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

/** Most recently made first, then id (as the cost sheets list). */
export function costSheetRecentFirst(a: CostSheet, b: CostSheet): number {
  return b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);
}

function byId<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

function recordLot(
  link: BatchLot,
  lotById: Map<string, MaterialLot>,
  supplierById: Map<string, Supplier>,
): BatchRecordLot {
  const lot = lotById.get(link.lotId) ?? null;
  const supplier = lot === null || lot.supplierId === null ? null : (supplierById.get(lot.supplierId) ?? null);
  const out: BatchRecordLot = { link, lot, supplier };
  if (lot === null) {
    out.codeNow = { now: null };
    return out;
  }
  if (lot.code !== link.lotCode) out.codeNow = { now: lot.code };
  const recordedSupplier = link.supplierName ?? null;
  const supplierNameNow = lot.supplierId === null ? null : (supplier?.name ?? null);
  if (recordedSupplier !== supplierNameNow) out.supplierNow = { now: supplierNameNow };
  return out;
}

/** Puts the gathered records together. Pure: no current value replaces a recorded one. */
export function assembleBatchRecord(sources: BatchRecordSources): BatchRecord {
  const { batch, version } = sources;
  const materialById = byId(sources.materials);
  const lotById = byId(sources.lots);
  const supplierById = byId(sources.suppliers);

  const lotBySlot = new Map<string, BatchRecordLot>();
  const strayLots: BatchRecordLot[] = [];
  const slots: { slot: string; kind: MaterialType; componentId: string | null; materialId: string; name: string }[] =
    [];
  const { waxes, oils, wick, vessel } = version.inputs;
  for (const row of [...waxes, ...oils]) {
    slots.push({
      slot: batchLotSlot({ part: "row", componentId: row.componentId }),
      kind: row.snapshot.type,
      componentId: row.componentId,
      materialId: row.materialId,
      name: row.snapshot.name,
    });
  }
  if (wick) slots.push({ slot: "wick", kind: "wick", componentId: null, materialId: wick.materialId, name: wick.snapshot.name });
  if (vessel) {
    slots.push({ slot: "vessel", kind: "vessel", componentId: null, materialId: vessel.materialId, name: vessel.snapshot.name });
  }
  const slotKeys = new Set(slots.map((s) => s.slot));
  for (const link of batch.lots ?? []) {
    const lot = recordLot(link, lotById, supplierById);
    const key = batchLotSlot(link);
    if (slotKeys.has(key) && !lotBySlot.has(key)) lotBySlot.set(key, lot);
    else strayLots.push(lot);
  }

  const planned = new Map(version.targets.components.map((c) => [c.componentId, c.targetMg]));
  const measured = new Map(batch.entries.map((e) => [e.componentId, e.actualMg]));
  const components: BatchRecordComponent[] = slots.map((s) => {
    const material = materialById.get(s.materialId);
    const component: BatchRecordComponent = {
      slot: s.slot,
      kind: s.kind,
      componentId: s.componentId,
      materialId: s.materialId,
      name: s.name,
      plannedMg: s.componentId === null ? null : (planned.get(s.componentId) ?? null),
      measuredMg: s.componentId === null ? null : (measured.get(s.componentId) ?? null),
      lot: lotBySlot.get(s.slot) ?? null,
    };
    if (!material) component.nameNow = { now: null };
    else if (material.name !== s.name) component.nameNow = { now: material.name };
    return component;
  });

  const photosBySession = new Map<string, BurnPhoto[]>();
  for (const photo of [...sources.burnPhotos].sort(photoOrder)) {
    const list = photosBySession.get(photo.sessionId) ?? [];
    list.push(photo);
    photosBySession.set(photo.sessionId, list);
  }
  const photosByInvestigation = new Map<string, InvestigationPhoto[]>();
  for (const photo of [...sources.investigationPhotos].sort(photoOrder)) {
    const list = photosByInvestigation.get(photo.investigationId) ?? [];
    list.push(photo);
    photosByInvestigation.set(photo.investigationId, list);
  }

  const followUpById = byId(sources.followUpBatches);
  const experimentSessionById = byId(sources.experimentSessions);
  const experimentsByInvestigation = new Map<string, BatchRecordExperiment[]>();
  const investigationById = byId(sources.investigations);
  for (const experiment of [...sources.experiments].sort(experimentOrder)) {
    const investigation = investigationById.get(experiment.investigationId);
    if (!investigation) continue;
    const list = experimentsByInvestigation.get(investigation.id) ?? [];
    list.push({
      experiment,
      hypothesis: investigation.hypotheses.find((h) => h.id === experiment.hypothesisId) ?? null,
      followUpBatch: followUpById.get(experiment.followUpBatchId) ?? null,
      burnTests: experiment.burnSessionIds
        .map((id) => experimentSessionById.get(id))
        .filter((s): s is BurnSession => s !== undefined),
    });
    experimentsByInvestigation.set(investigation.id, list);
  }

  const incomingInvestigationById = byId(sources.incomingInvestigations);
  const incomingBatchById = byId(sources.incomingBatches);

  return {
    batch,
    formula: sources.formula,
    version,
    components,
    strayLots,
    curePlan: sources.curePlan,
    plannedEntries: [...sources.plannedEntries].sort(productionPlanOrder),
    burnTests: [...sources.burnSessions]
      .sort(sessionAscending)
      .map((session) => ({ session, photos: photosBySession.get(session.id) ?? [] })),
    investigations: [...sources.investigations].sort(investigationAscending).map((investigation) => ({
      investigation,
      photos: photosByInvestigation.get(investigation.id) ?? [],
      experiments: experimentsByInvestigation.get(investigation.id) ?? [],
    })),
    followUpOf: [...sources.incomingExperiments].sort(experimentOrder).map((experiment) => {
      const investigation = incomingInvestigationById.get(experiment.investigationId) ?? null;
      return {
        experiment,
        investigation,
        hypothesis: investigation?.hypotheses.find((h) => h.id === experiment.hypothesisId) ?? null,
        batch: investigation === null ? null : (incomingBatchById.get(investigation.batchId) ?? null),
      };
    }),
    costSheets: [...sources.costSheets].sort(costSheetRecentFirst),
  };
}

function present<T>(items: (T | undefined)[]): T[] {
  return items.filter((item): item is T => item !== undefined);
}

/** v0.3 traceability: one batch's whole record, in one read-only transaction. */
export function createBatchRecordRepo(db: CandleDatabase): BatchRecordRepo {
  return {
    read: (batchId) =>
      guard(() =>
        db.transaction(
          "r",
          [
            db.batches,
            db.formulas,
            db.formulaVersions,
            db.materials,
            db.materialLots,
            db.suppliers,
            db.curePlans,
            db.productionPlans,
            db.burnSessions,
            db.burnPhotos,
            db.investigations,
            db.investigationPhotos,
            db.correctiveExperiments,
            db.costSheets,
          ],
          async () => {
            const batch = await db.batches.get(batchId);
            if (!batch) return undefined;
            const [formula, version] = await Promise.all([
              db.formulas.get(batch.formulaId),
              db.formulaVersions.get(batch.versionId),
            ]);
            // Only damaged data lacks these (formula delete is refused, restore checks links).
            if (!formula || !version) return undefined;

            const { waxes, oils, wick, vessel } = version.inputs;
            const materialIds = [
              ...new Set([...waxes, ...oils, ...(wick ? [wick] : []), ...(vessel ? [vessel] : [])].map((c) => c.materialId)),
            ];
            const lotIds = [...new Set((batch.lots ?? []).map((link) => link.lotId))];

            const [materials, lots, curePlan, plannedEntries, burnSessions, investigations, incomingExperiments, costSheets] =
              await Promise.all([
                db.materials.bulkGet(materialIds),
                db.materialLots.bulkGet(lotIds),
                db.curePlans.get(batch.id),
                db.productionPlans.where("batchId").equals(batch.id).toArray(),
                db.burnSessions.where("batchId").equals(batch.id).toArray(),
                db.investigations.where("batchId").equals(batch.id).toArray(),
                db.correctiveExperiments.where("followUpBatchId").equals(batch.id).toArray(),
                db.costSheets.where("batchId").equals(batch.id).toArray(),
              ]);
            const presentLots = present(lots);
            const supplierIds = [
              ...new Set(presentLots.map((lot) => lot.supplierId).filter((id): id is string => id !== null)),
            ];
            const sessionIds = burnSessions.map((s) => s.id);
            const investigationIds = investigations.map((i) => i.id);

            const [suppliers, burnPhotos, investigationPhotos, experiments, incomingInvestigations] = await Promise.all([
              db.suppliers.bulkGet(supplierIds),
              db.burnPhotos.where("sessionId").anyOf(sessionIds).toArray(),
              db.investigationPhotos.where("investigationId").anyOf(investigationIds).toArray(),
              db.correctiveExperiments.where("investigationId").anyOf(investigationIds).toArray(),
              db.investigations.bulkGet([...new Set(incomingExperiments.map((e) => e.investigationId))]),
            ]);
            const presentIncoming = present(incomingInvestigations);

            const [followUpBatches, experimentSessions, incomingBatches] = await Promise.all([
              db.batches.bulkGet([...new Set(experiments.map((e) => e.followUpBatchId))]),
              db.burnSessions.bulkGet([...new Set(experiments.flatMap((e) => e.burnSessionIds))]),
              db.batches.bulkGet([...new Set(presentIncoming.map((i) => i.batchId))]),
            ]);

            return assembleBatchRecord({
              batch,
              formula,
              version,
              materials: present(materials),
              lots: presentLots,
              suppliers: present(suppliers),
              curePlan: curePlan ?? null,
              plannedEntries,
              burnSessions,
              burnPhotos,
              investigations,
              investigationPhotos,
              experiments,
              followUpBatches: present(followUpBatches),
              experimentSessions: present(experimentSessions),
              incomingExperiments,
              incomingInvestigations: presentIncoming,
              incomingBatches: present(incomingBatches),
              // Version sheets have batchId null and are not in the index; still, keep only batch sheets.
              costSheets: costSheets.filter((sheet) => sheet.basis === "batch"),
            });
          },
        ),
      ),
  };
}

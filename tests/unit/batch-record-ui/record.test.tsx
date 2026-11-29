import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { BatchRecordReport, BatchRecordView, RecordFacts, RecordSections } from "@/components/batches/record";
import type { BatchRecord } from "@/lib/db";
import { MESSAGES } from "@/lib/messages";
import type { BurnSession, CostSheet, CorrectiveExperiment, Investigation } from "@/lib/types";
import { WB1_FIGURES } from "../../fixtures/cost-worked-batch";
import { makeItem } from "../batchtrace/fixtures";
import { clearAll, polyfillBrowser, seedBatch, seedFormula } from "../cost-ui/harness";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/batches/x/record",
}));

const R = MESSAGES.batchRecord;
const NOW = "2026-03-12T00:00:00.000Z";

beforeEach(async () => {
  polyfillBrowser();
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
  await clearAll();
});
afterEach(() => cleanup());

function fixture(patch: Partial<BatchRecord> = {}): BatchRecord {
  const item = makeItem({
    id: "abcdef12-0000",
    label: "Autumn A",
    wick: "Example Wick 4",
    vessel: "Example Jar",
    precisionMg: 100,
    targets: [{ componentId: "w1", targetMg: 184000 }],
  });
  return {
    batch: { ...item.batch, candlesMade: 12, sellable: 10 },
    formula: item.formula,
    version: item.version,
    components: [
      {
        slot: "row:w1",
        kind: "wax",
        componentId: "w1",
        materialId: "mat-w1",
        name: "Example Soy Wax",
        nameNow: { now: "Example Soy Wax 464" },
        plannedMg: 184000,
        measuredMg: 184230,
        lot: {
          link: { part: "row", componentId: "w1", lotId: "l1", lotCode: "LOT-TEST-001", supplierId: "s1", supplierName: "Example Wax Co" },
          lot: null,
          supplier: null,
          codeNow: { now: "LOT-TEST-009" },
          supplierNow: { now: null },
        },
      },
      {
        slot: "wick",
        kind: "wick",
        componentId: null,
        materialId: "mw",
        name: "Example Wick 4",
        nameNow: { now: null },
        plannedMg: null,
        measuredMg: null,
        lot: null,
      },
    ],
    strayLots: [],
    curePlan: null,
    plannedEntries: [],
    burnTests: [],
    investigations: [],
    followUpOf: [],
    costSheets: [],
    ...patch,
  };
}

const sheet = (patch: Partial<CostSheet> = {}): CostSheet => ({
  id: "cs1",
  basis: "batch",
  formulaId: "f1",
  versionId: "v1",
  batchId: "abcdef12-0000",
  ...WB1_FIGURES,
  copiedFromId: null,
  createdAt: NOW,
  updatedAt: NOW,
  title: "Price list sheet",
  ...patch,
});

describe("batch record sections", () => {
  it("shows the recorded values as the main text and the hints as 'Now reads as' lines", () => {
    render(<RecordSections record={fixture()} />);
    const rows = screen.getAllByTestId("record-component");
    const wax = within(rows[0]);
    expect(wax.getByText("Example Soy Wax")).toBeTruthy();
    expect(wax.getByText("LOT-TEST-001")).toBeTruthy();
    expect(wax.getByText("Example Wax Co")).toBeTruthy();
    expect(wax.getByText("Now reads as: Example Soy Wax 464")).toBeTruthy();
    expect(wax.getByText("Now reads as: LOT-TEST-009")).toBeTruthy();
    expect(wax.getByText("Now: no supplier")).toBeTruthy();
    expect(wax.getByText("184.0")).toBeTruthy();
    expect(wax.getByText("184.23")).toBeTruthy();
    const wick = within(rows[1]);
    expect(wick.getByText("Example Wick 4")).toBeTruthy();
    expect(wick.getByText("Now: missing")).toBeTruthy();
    expect(wick.getByText(R.noLot)).toBeTruthy();
  });

  it("says Not weighed for a wax with no measured weight, and lists stray lots", () => {
    const rec = fixture();
    rec.components[0] = { ...rec.components[0], measuredMg: null };
    rec.strayLots = [
      { link: { part: "row", componentId: "gone", lotId: "l9", lotCode: "STRAY-1", supplierId: null }, lot: null, supplier: null },
    ];
    render(<RecordSections record={rec} />);
    expect(within(screen.getAllByTestId("record-component")[0]).getByText(R.notWeighed)).toBeTruthy();
    expect(screen.getByTestId("record-stray-lots").textContent).toContain("STRAY-1");
  });

  it("shows an empty line for every section when there is nothing", () => {
    render(<RecordSections record={fixture()} />);
    for (const text of [R.cureNone, R.plannedNone, R.burnNone, R.investigationsNone, R.followUpNone, R.costNone]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it("labels hypotheses as the maker's ideas, apart from the observations", () => {
    const investigation: Investigation = {
      id: "i1",
      batchId: "abcdef12-0000",
      observedOn: "2026-03-15",
      title: "Rough top",
      issues: ["frosting"],
      notes: "White patches on the sides",
      checks: [],
      hypotheses: [{ id: "h1", text: "The jar was cold", status: "testing", createdAt: NOW, updatedAt: NOW }],
      archivedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    };
    const experiment: CorrectiveExperiment = {
      id: "e1",
      investigationId: "i1",
      hypothesisId: "h1",
      followUpBatchId: "b2",
      burnSessionIds: [],
      change: "Warmed the jar",
      createdAt: NOW,
      updatedAt: NOW,
    };
    const other = makeItem({ id: "b2b2b2b2-0000", label: "Autumn B" }).batch;
    render(
      <RecordSections
        record={fixture({
          investigations: [
            {
              investigation,
              photos: [],
              experiments: [{ experiment, hypothesis: investigation.hypotheses[0], followUpBatch: other, burnTests: [] }],
            },
          ],
        })}
      />,
    );
    const block = screen.getByTestId("record-hypotheses");
    expect(block.textContent).toContain("The jar was cold");
    expect(block.textContent).toContain(MESSAGES.candleFix.hypothesisAssessment(MESSAGES.candleFix.hypothesisStatus.testing));
    expect(within(block).getByRole("heading", { name: R.hypothesesHeading })).toBeTruthy();
    expect(screen.getByText(/White patches on the sides/).closest("[data-testid=record-hypotheses]")).toBeNull();
    const exp = screen.getByTestId("record-experiment");
    expect(within(exp).getByText("Warmed the jar")).toBeTruthy();
    expect(within(exp).getByRole("link", { name: R.experimentBatchRecord("Autumn B") }).getAttribute("href")).toBe(
      "/batches/b2b2b2b2-0000/record",
    );
  });

  it("shows the follow-up line for the investigated batch", () => {
    const investigated = makeItem({ id: "b3b3b3b3-0000", label: "Spring C" }).batch;
    render(
      <RecordSections
        record={fixture({
          followUpOf: [
            {
              experiment: {
                id: "e2",
                investigationId: "i9",
                hypothesisId: "h9",
                followUpBatchId: "abcdef12-0000",
                burnSessionIds: [],
                change: "Less oil",
                createdAt: NOW,
                updatedAt: NOW,
              },
              investigation: null,
              hypothesis: { id: "h9", text: "Too much oil", status: "open", createdAt: NOW, updatedAt: NOW },
              batch: investigated,
            },
          ],
        })}
      />,
    );
    const li = screen.getByTestId("record-follow-up-item");
    expect(li.textContent).toContain(`${R.followUpIntro} Spring C`);
    expect(li.textContent).toContain("Too much oil");
    expect(li.textContent).toContain("Less oil");
  });

  it("shows a burn test with its figures and conclusion", () => {
    const session: BurnSession = {
      id: "s1",
      batchId: "abcdef12-0000",
      testedOn: "2026-03-20",
      label: "First burn",
      milestoneId: null,
      candles: [
        {
          id: "c1",
          label: "A",
          wick: { materialId: null, name: "Example Wick 4" },
          coldThrow: "Faint",
          burns: [
            { id: "b1", durationMin: 120, weightBeforeMg: 200000, weightAfterMg: 197000, meltPoolDiameterMm: 60, flameHeightMm: 25, soot: "light" },
          ],
        },
      ],
      conclusion: "Burned evenly",
      createdAt: NOW,
      updatedAt: NOW,
    };
    render(<RecordSections record={fixture({ burnTests: [{ session, photos: [] }] })} />);
    const block = screen.getByTestId("record-burn-test");
    expect(within(block).getByText("First burn")).toBeTruthy();
    expect(within(block).getByText("Burned evenly")).toBeTruthy();
    expect(within(block).getByText(/Faint/)).toBeTruthy();
    expect(within(block).getByText("197.00 g")).toBeTruthy();
  });

  it("shows the WB-1 cost per sellable candle, the batch total and an incomplete note", () => {
    const incomplete = sheet({
      id: "cs2",
      title: "Missing prices",
      materials: WB1_FIGURES.materials.map((m, i) => (i === 0 ? { ...m, price: { source: "none" as const } } : m)),
    });
    render(<RecordSections record={fixture({ costSheets: [sheet(), incomplete, sheet({ id: "cs3", title: "None sellable", sellable: 0 })] })} />);
    const cards = screen.getAllByTestId("record-cost-sheet");
    expect(within(cards[0]).getByTestId("record-cost-per-sellable").textContent).toBe("₱216.11");
    expect(within(cards[0]).getByText(/₱2,161\.05/)).toBeTruthy();
    expect(within(cards[0]).queryByTestId("record-cost-incomplete")).toBeNull();
    expect(cards[0].textContent).toContain("As saved on Mar 12, 2026");
    expect(within(cards[1]).getByTestId("record-cost-incomplete").textContent).toBe("Incomplete: 1 material price missing");
    expect(within(cards[2]).getByTestId("record-cost-per-sellable").textContent).toBe(MESSAGES.cost.perSellableNone);
    expect(within(cards[0]).getByRole("link", { name: R.costOpenFor("Price list sheet") }).getAttribute("href")).toBe("/costs/cs1");
  });

  it("shows the header facts with the version and counts", () => {
    render(<RecordFacts record={fixture()} />);
    expect(screen.getByText("12 made, 10 sellable")).toBeTruthy();
    expect(screen.getByRole("link", { name: "version 1" })).toBeTruthy();
  });
});

describe("batch record page and report from stored data", () => {
  it("renders the printable report with the certify-nothing statement", async () => {
    const seeded = await seedFormula();
    const batch = await seedBatch(seeded.version.id, { candlesMade: 12, sellable: 10 });
    render(<BatchRecordReport batchId={batch.id} />);
    expect(await screen.findByTestId("record-report")).toBeTruthy();
    expect(screen.getByTestId("record-report-statement").textContent).toBe(R.reportStatement);
    expect(screen.getByTestId("report-actions").className).toContain("print:hidden");
    // The Print button reads its label from the batch record's own messages (v0.3.1).
    expect(within(screen.getByTestId("report-actions")).getByRole("button", { name: R.reportPrint })).toBeTruthy();
    expect(screen.getByText(/^Prepared on /)).toBeTruthy();
    expect(screen.getByTestId("record-version")).toBeTruthy();
    expect(screen.getByText(R.costNone)).toBeTruthy();
  });

  it("renders the page with a link to the report, and a not-found state", async () => {
    const seeded = await seedFormula();
    const batch = await seedBatch(seeded.version.id);
    const view = render(<BatchRecordView batchId={batch.id} />);
    const link = await screen.findByRole("link", { name: R.printableReport });
    expect(link.getAttribute("href")).toBe(`/batches/${batch.id}/record/report`);
    view.unmount();
    render(<BatchRecordView batchId="missing" />);
    expect(await screen.findByRole("heading", { name: MESSAGES.batches.notFoundTitle })).toBeTruthy();
  });
});

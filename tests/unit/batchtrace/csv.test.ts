import { describe, expect, it } from "vitest";
import { batchCsvFileName, buildBatchCsv } from "@/lib/batchtrace";
import { WB1_FIGURES } from "../../fixtures/cost-worked-batch";
import type { CostSheet } from "@/lib/types";
import { comp, makeItem, makeLot } from "./fixtures";

const NOW = "2026-01-01T00:00:00.000Z";
const sheet = (patch: Partial<CostSheet> = {}): CostSheet => ({
  id: "cs1",
  basis: "batch",
  formulaId: "f1",
  versionId: "v1",
  batchId: "b1",
  ...WB1_FIGURES,
  copiedFromId: null,
  createdAt: NOW,
  updatedAt: NOW,
  ...patch,
});

const BOM = "﻿";
const HEADER =
  "Batch,Batch ID,Production date,Formula,Version,Component,Material,Planned (g),Measured (g),Lot code,Supplier,Lot received,Cure plan,Burn tests,Investigations,Latest cost per sellable candle (PHP),Latest cost sheet has all prices";

const rows = (csv: string) => csv.slice(BOM.length).split("\r\n").slice(0, -1);

describe("buildBatchCsv", () => {
  it("is the BOM and the header row for no items", () => {
    expect(buildBatchCsv([])).toBe(BOM + HEADER + "\r\n");
  });

  it("writes one row per component, with CRLF line ends", () => {
    const item = makeItem({
      id: "abcdef12-0000",
      label: "Autumn A",
      producedOn: "2026-03-10",
      formulaName: "Cedar Blend",
      versionNumber: 3,
      hasCurePlan: true,
      burnTestCount: 2,
      waxes: [comp("w1", "Example Soy Wax"), comp("w2", "Example Coco Wax")],
      oils: [comp("o1", "Example Cedar Oil")],
      wick: "Example Wick 4",
      vessel: "Example Jar",
      targets: [
        { componentId: "w1", targetMg: 100000 },
        { componentId: "w2", targetMg: 50040 },
        { componentId: "o1", targetMg: 16000 },
      ],
      entries: [
        { componentId: "w1", actualMg: 100234 },
        { componentId: "o1", actualMg: 16005 },
      ],
      precisionMg: 100,
      lots: [
        makeLot({
          lotId: "l1",
          componentId: "w1",
          recordedCode: "LOT-TEST-001",
          recordedSupplierId: "s1",
          recordedSupplierName: "Example Wax Co",
          currentSupplierId: "s1",
          receivedOn: "2026-02-01",
        }),
        makeLot({ lotId: "l2", part: "wick", recordedCode: "WICK-LOT-9" }),
      ],
    });
    const csv = buildBatchCsv([item]);
    expect(csv.startsWith(BOM + HEADER + "\r\n")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(csv).not.toMatch(/[^\r]\n/);
    const r = rows(csv);
    expect(r).toHaveLength(1 + 5);
    const pre = "Autumn A,abcdef12-0000,2026-03-10,Cedar Blend,3";
    expect(r[1]).toBe(
      `${pre},Wax,Example Soy Wax,100.0,100.23,LOT-TEST-001,Example Wax Co,2026-02-01,Yes,2,0,,`,
    );
    expect(r[2]).toBe(`${pre},Wax,Example Coco Wax,50.0,,,,,Yes,2,0,,`);
    expect(r[3]).toBe(`${pre},Fragrance oil,Example Cedar Oil,16.0,16.01,,,,Yes,2,0,,`);
    expect(r[4]).toBe(`${pre},Wick,Example Wick 4,,,WICK-LOT-9,,,Yes,2,0,,`);
    expect(r[5]).toBe(`${pre},Vessel,Example Jar,,,,,,Yes,2,0,,`);
  });

  it("writes no row for a missing wick or vessel, and No for no cure plan", () => {
    const item = makeItem({ id: "abcdef12-0000", label: "L", wick: null, vessel: null });
    const r = rows(buildBatchCsv([item]));
    expect(r).toHaveLength(2);
    expect(r[1].endsWith(",No,0,0,,")).toBe(true);
  });

  it("uses the default title when the label is blank", () => {
    const r = rows(buildBatchCsv([makeItem({ id: "3f2a9c10-2222", label: "  " })]));
    expect(r[1].startsWith("Batch 3F2A9C10,3f2a9c10-2222,")).toBe(true);
  });

  it("takes the recorded snapshot for code and supplier, the current lot for received", () => {
    const item = makeItem({
      id: "abcdef12-0000",
      label: "L",
      lots: [
        makeLot({
          lotId: "l1",
          componentId: "w1",
          recordedCode: "OLD-CODE",
          currentCode: "NEW-CODE",
          recordedSupplierId: "s1",
          recordedSupplierName: "Recorded Co",
          currentSupplierId: "s2",
          currentSupplierName: "Current Co",
          receivedOn: "2026-01-15",
        }),
      ],
    });
    const r = rows(buildBatchCsv([item]));
    expect(r[1]).toContain(",OLD-CODE,Recorded Co,2026-01-15,");
    expect(r[1]).not.toContain("NEW-CODE");
    expect(r[1]).not.toContain("Current Co");
  });

  it("quotes commas, quotes and newlines (RFC 4180)", () => {
    const item = makeItem({ id: "abcdef12-0000", label: 'Say "hi", ok\nnext', formulaName: "A,B" });
    const csv = buildBatchCsv([item]);
    expect(csv).toContain('"Say ""hi"", ok\nnext"');
    expect(csv).toContain(',"A,B",');
  });

  it("guards against formula injection", () => {
    const eq = buildBatchCsv([makeItem({ id: "abcdef12-0000", label: "=SUM(A1)" })]);
    expect(eq).toContain("'=SUM(A1),abcdef12-0000");
    const minus = buildBatchCsv([makeItem({ id: "abcdef12-0000", label: "-5" })]);
    expect(minus).toContain("'-5,abcdef12-0000");
    const plus = buildBatchCsv([makeItem({ id: "abcdef12-0000", label: "+1", formulaName: "@x" })]);
    expect(plus).toContain("'+1,");
    expect(plus).toContain(",'@x,");
  });

  it("keeps the given order of items", () => {
    const r = rows(
      buildBatchCsv([
        makeItem({ id: "bbbbbbbb-0000", label: "B" }),
        makeItem({ id: "aaaaaaaa-0000", label: "A" }),
      ]),
    );
    expect(r[1].startsWith("B,")).toBe(true);
    expect(r[2].startsWith("A,")).toBe(true);
  });
});

describe("buildBatchCsv investigations and latest cost", () => {
  const tailOf = (item: ReturnType<typeof makeItem>) => rows(buildBatchCsv([item]))[1].split(",").slice(-5);

  it("writes the investigation count on every row", () => {
    const r = rows(buildBatchCsv([makeItem({ id: "abcdef12-0000", label: "L", investigationCount: 3, wick: "W", vessel: "V" })]));
    expect(r).toHaveLength(4);
    for (const row of r.slice(1)) expect(row.split(",").slice(-3, -2)).toEqual(["3"]);
  });

  it("writes the WB-1 cost per sellable candle as a plain decimal (216.11) and Yes for a complete sheet", () => {
    const tail = tailOf(makeItem({ id: "abcdef12-0000", label: "L", latestCostSheet: sheet() }));
    expect(tail.slice(-2)).toEqual(["216.11", "Yes"]);
  });

  it("writes No when material prices are missing", () => {
    const missing = sheet({
      materials: WB1_FIGURES.materials.map((m, i) => (i === 0 ? { ...m, price: { source: "none" as const } } : m)),
    });
    const tail = tailOf(makeItem({ id: "abcdef12-0000", label: "L", latestCostSheet: missing }));
    expect(tail[4]).toBe("No");
    expect(tail[3]).toMatch(/^\d+\.\d\d$/);
  });

  it("leaves the cost empty for zero sellable, but still says if the sheet is complete", () => {
    const tail = tailOf(makeItem({ id: "abcdef12-0000", label: "L", latestCostSheet: sheet({ sellable: 0 }) }));
    expect(tail.slice(-2)).toEqual(["", "Yes"]);
  });

  it("leaves both empty without a sheet", () => {
    expect(tailOf(makeItem({ id: "abcdef12-0000", label: "L" })).slice(-2)).toEqual(["", ""]);
  });
});

describe("batchCsvFileName", () => {
  it("builds the file name from a local date", () => {
    expect(batchCsvFileName("2026-11-21")).toBe("candlelab-batches-20261121.csv");
  });
});

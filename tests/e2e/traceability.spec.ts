import { test, expect, type Browser, type Page, type TestInfo } from "@playwright/test";
import { MESSAGES } from "@/lib/messages";
import { WB1_INPUTS } from "../fixtures/cost-worked-batch";
import { addPhotos, createSession, parseCsv, readText } from "./helpers-burn";
import { addInvestigationPhotos, createExperiment, recordInvestigation } from "./helpers-candlefix";
import { WB1, backToSheet, createSheetFromBatch, fillCounts, saveSheet, setUpWB1, tid } from "./helpers-cost";
import { amountField, saveButton } from "./helpers-checks";
import { SLOW, expectNoSideScroll, waitForHeading } from "./helpers-flow";
import {
  clearFiltersButton,
  exportCsvButton,
  expectCount,
  fillLot,
  listedBatchTitles,
  lotEditor,
  openBatches,
  openLots,
  openSuppliers,
  expectDone,
  search,
  setDateFilter,
  setSelectFilter,
  supplierEditor,
  filterField,
  filterToggle,
  todayStamp,
} from "./helpers-lots";
import { addCurePlan, checkScreen, exportBackup, openCreateForm, restoreFile, productionDate, batchLabel, submitCreate, visible } from "./helpers-schedule";

const R = MESSAGES.batchRecord;
const CSV = MESSAGES.batchCsv;

const FIRST = WB1_INPUTS.batchLabel; // "CL-2611-A", the batch the record is about
const FIRST_DATE = "2026-11-20"; // fixed by createWB1Batch
const FOLLOW = "Follow B";
const FOLLOW_DATE = "2026-11-26";
const LOT = WB1_INPUTS.lot.soy.code;
const NEW_LOT = "SOY-RENAMED-02";
const NEW_SUPPLIER = "Demo Supply Renamed";
const HYPOTHESIS = "The container was cold when I poured.";

const VIEWPORTS = [
  { name: "desktop 1280x800", width: 1280, height: 800 },
  { name: "phone 375x812", width: 375, height: 812 },
] as const;

/** Whitespace squeezed, and the report's "Prepared on <date>" line removed. */
const normalise = (text: string) =>
  text
    .replace(/Prepared on [A-Za-z]+ \d{1,2}, \d{4}/g, "Prepared on DATE")
    .replace(/\s+/g, " ")
    .trim();

const mainText = async (page: Page) => normalise(await page.locator("main").filter({ visible: true }).first().innerText());
const section = (page: Page, id: string) => page.getByTestId(id).filter({ visible: true });

/** Chooses a select option whose text contains `part`, and waits until the control shows it. */
async function pickFilter(page: Page, key: "lot" | "supplier" | "formula", part: string) {
  const field = filterField(page, key);
  const option = field.locator("option", { hasText: part }).first();
  await expect(option).toBeAttached({ timeout: SLOW });
  const label = ((await option.textContent()) ?? "").trim();
  await setSelectFilter(page, key, label);
}

async function openFilters(page: Page) {
  if ((await filterField(page, "lot").count()) === 0) await filterToggle(page).click();
  await expect(filterField(page, "lot")).toBeVisible({ timeout: SLOW });
}

async function downloadCsv(page: Page, testInfo: TestInfo): Promise<string> {
  const downloadPromise = page.waitForEvent("download");
  await exportCsvButton(page).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(`candlelab-batches-${todayStamp()}.csv`);
  const file = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(file);
  return readText(file);
}

async function expectListed(page: Page, titles: string[], total = 2) {
  await expectCount(page, titles.length, total);
  expect(await listedBatchTitles(page)).toEqual(titles);
}

/** The first batch's content, as the record page and the report both show it. `renamed` once the lot and supplier were edited. */
async function expectRecordContent(page: Page, perSellable: string, renamed: boolean) {
  const facts = section(page, "record-facts");
  await expect(facts).toBeVisible({ timeout: SLOW });
  await expect(facts).toContainText(FIRST);
  await expect(facts).toContainText(WB1.formula);
  await expect(facts.getByRole("link", { name: "version 1" })).toBeVisible();

  const version = section(page, "record-version");
  await expect(version).toBeVisible({ timeout: SLOW });
  const wax = version.getByTestId("record-component").filter({ hasText: WB1.wax });
  await expect(wax).toContainText("925.93"); // planned
  await expect(wax).toContainText("1630.50"); // measured
  await expect(wax).toContainText(LOT); // as recorded
  await expect(wax).toContainText(WB1.supplier);
  const oilA = version.getByTestId("record-component").filter({ hasText: WB1.oilA });
  await expect(oilA).toContainText("59.26");
  await expect(oilA).toContainText("130.44");
  const hints = version.getByTestId("now-reads-as");
  if (renamed) {
    await expect(wax.getByTestId("now-reads-as").first()).toContainText(R.nowReadsAs(NEW_LOT));
    await expect(wax).toContainText(R.nowReadsAs(NEW_SUPPLIER));
    await expect(wax).toContainText(LOT);
    await expect(wax).toContainText(WB1.supplier);
    await expect(hints.first()).toBeVisible();
  } else {
    await expect(hints).toHaveCount(0);
  }

  await expect(section(page, "record-cure")).toContainText("14 days");
  await expect(section(page, "record-cure").getByTestId("record-milestone").filter({ hasText: "Planned burn test" })).toHaveCount(1);

  const burns = section(page, "record-burns");
  await expect(burns.getByTestId("record-burn-test")).toHaveCount(2);
  const one = burns.getByRole("article", { name: "Burn one" });
  await expect(one).toContainText("Burned evenly");
  await expect(one.locator("img").first()).toBeVisible();
  await expect
    .poll(() => one.locator("img").first().evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: SLOW })
    .toBeGreaterThan(0);
  const two = burns.getByRole("article", { name: "Burn two" });
  await expect(two).toContainText("Second run notes");
  await expect(two.locator("img")).toHaveCount(0);

  const inv = section(page, "record-investigations");
  await expect(inv.getByTestId("record-investigation")).toHaveCount(1);
  await expect(inv).toContainText("Rough top");
  await expect(inv).toContainText("White patches over the surface.");
  await expect(inv).toContainText("Written down as warm");
  const ideas = inv.getByTestId("record-hypotheses");
  await expect(ideas).toContainText(R.hypothesesHeading);
  await expect(ideas).toContainText(HYPOTHESIS);
  await expect(ideas).not.toContainText("White patches over the surface.");
  await expect(inv.getByTestId("record-experiment")).toContainText("Warmed the jar");
  await expect(inv.getByTestId("record-experiment")).toContainText("Follow run");
  await expect(inv.getByTestId("record-experiment")).toContainText(FOLLOW);

  await expect(section(page, "record-follow-up")).toContainText(R.followUpNone);

  const cost = section(page, "record-costs");
  await expect(cost.getByTestId("record-cost-sheet")).toHaveCount(1);
  await expect(cost).toContainText("Trace cost sheet");
  await expect(cost.getByTestId("record-cost-per-sellable")).toHaveText(perSellable);
  await expect(cost.getByTestId("record-cost-incomplete")).toHaveCount(0);
}

async function revise(page: Page, formulaUrl: string) {
  await page.goto(formulaUrl);
  await waitForHeading(page, WB1.formula);
  await visible(
    page
      .getByRole("link", { name: "Revise", exact: true })
      .or(page.getByRole("button", { name: "Revise", exact: true })),
  )
    .first()
    .click();
  await expect(page.getByText("Revising version 1. Saving creates version 2.")).toBeVisible({ timeout: SLOW });
  await amountField(page).fill("1200");
  await saveButton(page).click();
  await expect(page).toHaveURL(/\/formulas\/[^/?]+(\?saved=1)?$/, { timeout: SLOW });
  await expect(page.getByText("Saved as version 2")).toBeVisible({ timeout: SLOW });
}

for (const vp of VIEWPORTS) {
  test.describe(`v0.3 traceability at ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    const phone = vp.width === 375;

    test("formula to cost sheet, find, record, report, CSV, backup and restore into a fresh profile", async ({
      page,
      browser,
    }, testInfo) => {
      test.setTimeout(900_000);
      const noScroll = async (where: string, p: Page = page) => {
        if (phone) await expectNoSideScroll(p, where);
      };

      // 1 and 2. Formula, version 1, supplier, priced lots, and the first batch (lots linked, counts made and sellable).
      const { formulaUrl, batchId } = await setUpWB1(page);
      await expect(page.getByText("Batch saved")).toBeVisible({ timeout: SLOW });

      // 3. Cure plan, two burn tests (one with a photo), an investigation, a revised version and follow-up batch, burn test and experiment.
      await addCurePlan(page, batchId, { cure: "14", rows: [{ kind: "burnTest", offset: "3" }] });
      await createSession(page, batchId, {
        date: "2026-11-22",
        label: "Burn one",
        candles: [
          {
            wickText: "Example Wick 4",
            burns: [{ minutes: "120", before: "200", after: "197", diameter: "60", flame: "25", soot: "Light", notes: "Even pool" }],
            coldThrow: "Faint",
          },
        ],
        conclusion: "Burned evenly",
      });
      await addPhotos(page, 1);
      await createSession(page, batchId, {
        date: "2026-11-24",
        label: "Burn two",
        candles: [{ wickText: "Example Wick 4", burns: [{ minutes: "180", before: "197", after: "192", soot: "None seen" }] }],
        notes: "Second run notes",
      });
      const investigationId = await recordInvestigation(page, batchId, {
        title: "Rough top",
        issues: ["frosting"],
        notes: "White patches over the surface.",
        checks: [{ itemId: "frosting.pour-temperature", note: "Written down as warm" }],
        hypotheses: [{ text: HYPOTHESIS }],
      });
      await addInvestigationPhotos(page, 1);

      await revise(page, formulaUrl);
      await page.goto(formulaUrl);
      await waitForHeading(page, WB1.formula);
      await openCreateForm(page);
      await productionDate(page).fill(FOLLOW_DATE);
      await batchLabel(page).fill(FOLLOW);
      await fillCounts(page, "6", "5");
      const followId = await submitCreate(page);
      await expect(page.getByRole("link", { name: "version 2" })).toBeVisible({ timeout: SLOW });
      await createSession(page, followId, {
        date: "2026-11-27",
        label: "Follow run",
        candles: [{ wickText: "Example Wick 4", burns: [{ minutes: "60" }] }],
      });
      await createExperiment(page, investigationId, {
        hypothesis: 1,
        batchTitle: FOLLOW,
        burnTests: ["Follow run"],
        change: "Warmed the jar",
      });

      // 4. Cost sheet from the first batch.
      await createSheetFromBatch(page, batchId, { title: "Trace cost sheet" });
      await saveSheet(page);
      await backToSheet(page);
      const perSellable = ((await tid(page, "cost-per-sellable").innerText()) ?? "").trim();
      expect(perSellable).toMatch(/^₱[\d,]+\.\d\d$/);
      await noScroll("cost sheet");

      // 5. Find the batch: search by lot code, then each filter.
      await openBatches(page);
      await expectListed(page, [FOLLOW, FIRST]);
      await noScroll("batches list");
      await search(page, LOT);
      await expectListed(page, [FIRST]);
      await search(page, "NO-SUCH-LOT");
      await expectCount(page, 0, 2);
      await clearFiltersButton(page).click();
      await expectListed(page, [FOLLOW, FIRST]);
      await openFilters(page);
      await pickFilter(page, "lot", LOT);
      await expectListed(page, [FIRST]);
      await clearFiltersButton(page).click();
      await expectListed(page, [FOLLOW, FIRST]);
      await openFilters(page);
      await pickFilter(page, "supplier", WB1.supplier);
      await expectListed(page, [FIRST]);
      await clearFiltersButton(page).click();
      await expectListed(page, [FOLLOW, FIRST]);
      await openFilters(page);
      await pickFilter(page, "formula", WB1.formula);
      await expectListed(page, [FOLLOW, FIRST]); // both are batches of this formula
      await setDateFilter(page, "from", FIRST_DATE);
      await setDateFilter(page, "to", FIRST_DATE);
      await expectListed(page, [FIRST]);
      await setDateFilter(page, "from", FOLLOW_DATE);
      await setDateFilter(page, "to", FOLLOW_DATE);
      await expectListed(page, [FOLLOW]);
      await clearFiltersButton(page).click();
      await expectListed(page, [FOLLOW, FIRST]);

      // 6. The record, from the list row and from the batch page.
      const row = page.getByTestId("batch-row").filter({ visible: true }).filter({ hasText: FIRST });
      await row.getByRole("link", { name: R.linkLabel, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/batches/${batchId}/record$`), { timeout: SLOW });
      await waitForHeading(page, R.pageTitle(FIRST));
      await expectRecordContent(page, perSellable, false);
      await page.goto(`/batches/${batchId}`);
      await waitForHeading(page, FIRST);
      await visible(page.getByRole("link", { name: R.linkLabel, exact: true })).click();
      await expect(page).toHaveURL(new RegExp(`/batches/${batchId}/record$`), { timeout: SLOW });
      await waitForHeading(page, R.pageTitle(FIRST));
      await expectRecordContent(page, perSellable, false);

      // Edit the lot's code and the supplier's name: the record keeps what was recorded and adds the hint.
      await openLots(page);
      await visible(page.getByRole("button", { name: `Edit lot ${LOT}`, exact: true })).click();
      await expect(lotEditor(page)).toBeVisible({ timeout: SLOW });
      await fillLot(page, { code: NEW_LOT });
      await lotEditor(page).getByRole("button", { name: "Save", exact: true }).click();
      await expectDone(page, "Saved.");
      await openSuppliers(page);
      await visible(page.getByRole("button", { name: `Edit supplier ${WB1.supplier}`, exact: true })).click();
      await expect(supplierEditor(page)).toBeVisible({ timeout: SLOW });
      await supplierEditor(page).getByLabel("Name", { exact: true }).fill(NEW_SUPPLIER);
      await supplierEditor(page).getByRole("button", { name: "Save", exact: true }).click();
      await expectDone(page, "Saved.");

      const recordUrl = `/batches/${batchId}/record`;
      const reportUrl = `${recordUrl}/report`;
      await page.goto(recordUrl);
      await waitForHeading(page, R.pageTitle(FIRST));
      await expectRecordContent(page, perSellable, true);
      if (phone) await checkScreen(page, "batch record at 375");
      const recordBefore = await mainText(page);

      // The printable report.
      await visible(page.getByRole("link", { name: R.printableReport })).click();
      await expect(page).toHaveURL(new RegExp(`${reportUrl}$`), { timeout: SLOW });
      const report = page.getByTestId("record-report").filter({ visible: true });
      await expect(report).toBeVisible({ timeout: SLOW });
      await expect(report.getByRole("heading", { level: 1, name: R.reportTitle })).toBeVisible();
      await expect(report.getByTestId("record-report-statement")).toHaveText(R.reportStatement);
      await expect(report.getByTestId("record-report-statement")).toContainText("certify nothing");
      await expectRecordContent(page, perSellable, true);
      if (phone) await checkScreen(page, "batch report at 375");
      const reportBefore = await mainText(page);
      await page.emulateMedia({ media: "print" });
      await expect(page.locator("nav").filter({ visible: true })).toHaveCount(0);
      await expect(page.getByTestId("report-actions")).toBeHidden();
      await expect(section(page, "record-version")).toBeVisible();
      await page.emulateMedia({ media: "screen" });

      // 7. The batches CSV.
      await openBatches(page);
      const csvBefore = await downloadCsv(page, testInfo);
      expect(csvBefore.charCodeAt(0), "UTF-8 BOM").toBe(0xfeff);
      checkCsv(csvBefore, perSellable);

      // 8. Backup, then restore (Replace) into a fresh browser context.
      const { file, backup } = await exportBackup(page, testInfo);
      expect(backup.formatVersion).toBe(7);
      const ctx = await browser.newContext({
        baseURL: testInfo.project.use.baseURL,
        viewport: { width: vp.width, height: vp.height },
      });
      try {
        const fresh = await ctx.newPage();
        await restoreFile(fresh, file, false);
        await expectAfterRestore(fresh, browser, testInfo, {
          recordUrl,
          reportUrl,
          recordBefore,
          reportBefore,
          csvBefore,
          batchId,
          perSellable,
        });
        if (phone) await noScroll("restored record", fresh);
      } finally {
        await ctx.close();
      }
    });
  });
}

/** The header and the first batch's rows of the batches CSV. */
function checkCsv(csv: string, perSellable: string) {
  const rows = parseCsv(csv.slice(1));
  const header: string[] = [
    CSV.batch, CSV.batchId, CSV.productionDate, CSV.formula, CSV.version, CSV.component, CSV.material,
    CSV.plannedG, CSV.measuredG, CSV.lotCode, CSV.supplier, CSV.lotReceived, CSV.curePlan, CSV.burnTests,
    CSV.investigations, CSV.latestCostPerSellable, CSV.latestCostComplete,
  ];
  expect(rows[0]).toEqual(header);
  const col = (r: string[], name: string) => r[header.indexOf(name)];
  const first = rows.slice(1).filter((r) => col(r, CSV.batch) === FIRST);
  expect(first.length, "one row per component of the first batch").toBe(5);
  const wax = first.find((r) => col(r, CSV.component) === CSV.componentWax)!;
  expect(col(wax, CSV.lotCode), "the lot as recorded, not as renamed").toBe(LOT);
  expect(col(wax, CSV.supplier)).toBe(WB1.supplier);
  expect(col(wax, CSV.version)).toBe("1");
  for (const r of first) {
    expect(col(r, CSV.burnTests)).toBe("2");
    expect(col(r, CSV.investigations)).toBe("1");
    expect(col(r, CSV.curePlan)).toBe(CSV.yes);
    expect(col(r, CSV.latestCostPerSellable)).toBe(perSellable.replace(/[₱,]/g, ""));
    expect(col(r, CSV.latestCostComplete)).toBe(CSV.yes);
  }
  const follow = rows.slice(1).filter((r) => col(r, CSV.batch) === FOLLOW);
  expect(follow.length).toBeGreaterThan(0);
  for (const r of follow) {
    expect(col(r, CSV.version)).toBe("2");
    expect(col(r, CSV.burnTests)).toBe("1");
    expect(col(r, CSV.investigations)).toBe("0");
    expect(col(r, CSV.latestCostPerSellable)).toBe("");
    expect(col(r, CSV.latestCostComplete)).toBe("");
  }
}

async function expectAfterRestore(
  fresh: Page,
  _browser: Browser,
  testInfo: TestInfo,
  x: {
    recordUrl: string;
    reportUrl: string;
    recordBefore: string;
    reportBefore: string;
    csvBefore: string;
    batchId: string;
    perSellable: string;
  },
) {
  await fresh.goto(x.recordUrl);
  await waitForHeading(fresh, R.pageTitle(FIRST));
  await expectRecordContent(fresh, x.perSellable, true);
  expect(await mainText(fresh), "the record page reads the same after the restore").toBe(x.recordBefore);

  await fresh.goto(x.reportUrl);
  await expect(fresh.getByTestId("record-report").filter({ visible: true })).toBeVisible({ timeout: SLOW });
  await expectRecordContent(fresh, x.perSellable, true);
  expect(await mainText(fresh), "the report reads the same after the restore").toBe(x.reportBefore);

  await openBatches(fresh);
  const csvAfter = await downloadCsv(fresh, testInfo);
  expect(csvAfter, "the CSV is identical byte for byte").toBe(x.csvBefore);
}

import { test, expect, type Page } from "@playwright/test";
import { MESSAGES } from "@/lib/messages";
import { WB1_INPUTS } from "../fixtures/cost-worked-batch";
import { addPhotos, createSession } from "./helpers-burn";
import { addInvestigationPhotos, createExperiment, recordInvestigation } from "./helpers-candlefix";
import { WB1, createSheetFromBatch, createWB1Batch, saveSheet, setUpWB1 } from "./helpers-cost";
import { SLOW, expectNoSideScroll, expectTapHeight, waitForHeading } from "./helpers-flow";
import { visible } from "./helpers-schedule";

const R = MESSAGES.batchRecord;
const TITLE = WB1_INPUTS.batchLabel;

test.setTimeout(420_000);

const section = (page: Page, id: string) => page.getByTestId(id).filter({ visible: true });

/** A batch with lots, a burn test with a photo, an investigation with a hypothesis and an experiment, and a cost sheet. */
async function buildRecord(page: Page) {
  const { formulaUrl, batchId } = await setUpWB1(page);
  await createSession(page, batchId, {
    label: "First burn",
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
  const investigationId = await recordInvestigation(page, batchId, {
    title: "Rough top",
    issues: ["frosting"],
    notes: "White patches over the surface.",
    checks: [{ itemId: "frosting.pour-temperature", note: "Written down as warm" }],
    hypotheses: [{ text: "The container was cold when I poured." }],
  });
  await addInvestigationPhotos(page, 1);
  const followId = await createWB1Batch(page, formulaUrl, { label: "Follow B", made: "6", sellable: "5" });
  await createSession(page, followId, {
    label: "Follow run",
    candles: [{ wickText: "Example Wick 4", burns: [{ minutes: "60" }] }],
  });
  await createExperiment(page, investigationId, {
    hypothesis: 1,
    batchTitle: "Follow B",
    burnTests: ["Follow run"],
    change: "Warmed the jar",
  });
  await createSheetFromBatch(page, batchId, { title: "Chain cost sheet" });
  await saveSheet(page);
  return { batchId, followId };
}

async function expectRecordContent(page: Page) {
  const version = section(page, "record-version");
  await expect(version).toBeVisible({ timeout: SLOW });
  const wax = version.getByTestId("record-component").filter({ hasText: WB1.wax });
  await expect(wax).toContainText("1630.50");
  await expect(wax).toContainText(WB1_INPUTS.lot.soy.code);
  await expect(wax).toContainText(WB1.supplier);
  await expect(version.getByRole("columnheader", { name: R.colLot })).toBeVisible();

  const burn = section(page, "record-burns");
  await expect(burn).toContainText("First burn");
  await expect(burn).toContainText("Burned evenly");
  await expect(burn).toContainText("Even pool");
  await expect(burn.locator("img").first()).toBeVisible();

  const inv = section(page, "record-investigations");
  await expect(inv).toContainText("Rough top");
  await expect(inv).toContainText("White patches over the surface.");
  await expect(inv).toContainText("Written down as warm");
  await expect(inv.locator("img").first()).toBeVisible();
  await expect(inv.getByTestId("record-hypotheses")).toContainText("The container was cold when I poured.");
  await expect(inv.getByTestId("record-hypotheses")).toContainText(R.hypothesesHeading);
  await expect(inv.getByTestId("record-experiment")).toContainText("Warmed the jar");
  await expect(inv.getByTestId("record-experiment")).toContainText("Follow run");

  const cost = section(page, "record-costs");
  await expect(cost).toContainText("Chain cost sheet");
  await expect(cost.getByTestId("record-cost-per-sellable")).toHaveText(/^₱[\d,]+\.\d\d$/);

  await expect(section(page, "record-follow-up")).toContainText(R.followUpNone);
}

test("batch record: open from the batch page and the list, sections, follow-up link, report, phone and print", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { batchId, followId } = await buildRecord(page);

  // From the batch page.
  await page.goto(`/batches/${batchId}`);
  await waitForHeading(page, TITLE);
  await visible(page.getByRole("link", { name: R.linkLabel, exact: true })).click();
  await expect(page).toHaveURL(new RegExp(`/batches/${batchId}/record$`), { timeout: SLOW });
  await waitForHeading(page, R.pageTitle(TITLE));
  await expectRecordContent(page);

  // The follow-up batch's record names the investigated batch.
  await section(page, "record-investigations")
    .getByTestId("record-experiment")
    .getByRole("link", { name: R.experimentBatchRecord("Follow B") })
    .click();
  await expect(page).toHaveURL(new RegExp(`/batches/${followId}/record$`), { timeout: SLOW });
  const followUp = section(page, "record-follow-up");
  await expect(followUp).toContainText(`${R.followUpIntro} ${TITLE}`, { timeout: SLOW });
  await expect(followUp).toContainText("Warmed the jar");
  await expect(followUp).toContainText("The container was cold when I poured.");

  // From the batches list: a link per row, next to the stretched row link.
  await page.goto("/batches");
  const row = page.getByTestId("batch-row").filter({ visible: true }).filter({ hasText: TITLE });
  await expect(row).toBeVisible({ timeout: SLOW });
  await row.getByRole("link", { name: R.linkLabel, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/batches/${batchId}/record$`), { timeout: SLOW });
  await waitForHeading(page, R.pageTitle(TITLE));

  // The printable report.
  await visible(page.getByRole("link", { name: R.printableReport })).click();
  await expect(page).toHaveURL(new RegExp(`/batches/${batchId}/record/report$`), { timeout: SLOW });
  const report = page.getByTestId("record-report").filter({ visible: true });
  await expect(report).toBeVisible({ timeout: SLOW });
  await expect(report.getByRole("heading", { level: 1, name: R.reportTitle })).toBeVisible();
  await expect(report.getByTestId("record-report-statement")).toHaveText(R.reportStatement);
  await expect(report).toContainText("Prepared on");
  await expect(visible(page.getByRole("button", { name: MESSAGES.burnCompare.reportPrint }))).toBeVisible();
  await expectRecordContent(page);

  // Phone: no sideways scroll, tap targets of 44px.
  await page.setViewportSize({ width: 375, height: 812 });
  await expectRecordContent(page);
  await expectNoSideScroll(page, "report at 375");
  await expectTapHeight(visible(page.getByRole("button", { name: MESSAGES.burnCompare.reportPrint })), "Print");
  await expectTapHeight(visible(page.getByRole("link", { name: R.backToRecord })), "Back to the batch record");
  await page.goto(`/batches/${batchId}/record`);
  await waitForHeading(page, R.pageTitle(TITLE));
  await expectNoSideScroll(page, "record at 375");
  await expectTapHeight(visible(page.getByRole("link", { name: R.printableReport })), "Printable report");
  await expectTapHeight(visible(page.getByRole("link", { name: R.backToBatch })), "Back to the batch");
  await page.goto("/batches");
  await expect(page.getByTestId("batch-row").filter({ visible: true }).first()).toBeVisible({ timeout: SLOW });
  await expectNoSideScroll(page, "list at 375");
  for (const link of await page.getByTestId("batch-record-link").filter({ visible: true }).all()) {
    await expectTapHeight(link, "Batch record link on a list row");
  }
  await page.goto(`/batches/${batchId}`);
  await waitForHeading(page, TITLE);
  await expectNoSideScroll(page, "batch page at 375");

  // Print: no app chrome or controls, content visible, nothing wider than the paper.
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.goto(`/batches/${batchId}/record/report`);
  await expect(page.getByTestId("record-report").filter({ visible: true })).toBeVisible({ timeout: SLOW });
  await expectRecordContent(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("nav").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByTestId("report-actions")).toBeHidden();
  await expect(page.getByRole("button", { name: MESSAGES.burnCompare.reportPrint })).toBeHidden();
  await expect(section(page, "record-version")).toBeVisible();
  await expect(section(page, "record-burns")).toBeVisible();
  const overflow = await page.evaluate(() => {
    const limit = document.documentElement.clientWidth;
    const wide: string[] = [];
    for (const el of document.querySelectorAll("[data-testid=record-report] table, [data-testid=record-report] img")) {
      if (el.getBoundingClientRect().right > limit + 1) wide.push(el.tagName);
    }
    return { wide, scroll: document.documentElement.scrollWidth, limit };
  });
  expect(overflow.wide).toEqual([]);
  expect(overflow.scroll).toBeLessThanOrEqual(overflow.limit);
  await page.emulateMedia({ media: "screen" });
});

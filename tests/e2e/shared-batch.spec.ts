import { test, expect, type Page } from "@playwright/test";
import { expectTapHeight } from "./helpers-flow";
import {
  SLOW,
  buildWE5,
  checkScreen,
  iso,
  openSchedule,
  planProduction,
  scheduleRows,
  submitCreate,
  visible,
  waitForHeading,
} from "./helpers-schedule";

/** L-1: two planned entries naming one batch are flagged, and the maker can pick which keeps it. */

/** Writes a copy of an entry with a new id and date, as older data or a restore would hold it. */
async function addSecondEntryOnSameBatch(page: Page, firstId: string, plannedOn: string) {
  return page.evaluate(
    async ({ firstId, plannedOn }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("candlelab");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const id = crypto.randomUUID();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("productionPlans", "readwrite");
        const store = tx.objectStore("productionPlans");
        const get = store.get(firstId);
        get.onsuccess = () => {
          store.put({ ...get.result, id, plannedOn, label: "Second run" });
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return id;
    },
    { firstId, plannedOn },
  );
}

async function flow(page: Page, phone: boolean) {
  test.setTimeout(240_000);
  await buildWE5(page);
  const formulaUrl = page.url().split("?")[0];

  const firstId = await planProduction(page, formulaUrl, { date: iso(3), label: "First run" });
  await visible(page.getByRole("link", { name: "Create batch" })).click();
  await waitForHeading(page, "Create batch");
  await submitCreate(page);

  const secondId = await addSecondEntryOnSameBatch(page, firstId, iso(6));

  // Schedule page: a note on both entries, with a link each.
  await openSchedule(page);
  const notes = page.getByTestId("shared-batch-note").filter({ visible: true });
  await expect(notes).toHaveCount(2, { timeout: SLOW });
  await expect(notes.first()).toContainText("Another planned entry also names this batch.");
  const openLink = notes.first().getByRole("link", { name: "Open entry" });
  if (phone) {
    await expectTapHeight(openLink, "schedule: Open entry");
    await checkScreen(page, "schedule with shared batch");
  }
  await expect(scheduleRows(page.getByRole("region", { name: "Done" }).filter({ visible: true }))).toHaveCount(2);

  // Open the second entry from the Schedule page.
  await notes.filter({ has: page.locator(`a[href="/schedule/plan/${secondId}"]`) }).getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/schedule/plan/${secondId}$`), { timeout: SLOW });
  await waitForHeading(page, "Second run");
  const section = page.getByTestId("shared-batch-section");
  await expect(section).toContainText("Another planned entry names this batch", { timeout: SLOW });
  await expect(section.getByRole("link", { name: /First run/ })).toHaveAttribute(
    "href",
    `/schedule/plan/${firstId}`,
  );
  const release = page.getByRole("button", { name: "Keep the batch on the other entry" });
  if (phone) {
    await expectTapHeight(release, "entry: release button");
    await expectTapHeight(section.getByRole("link", { name: /First run/ }), "entry: other entry link");
    await checkScreen(page, "entry with shared batch");
  }

  // Confirm: the dialog says what changes and what does not.
  await release.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("This entry becomes open again");
  await expect(dialog).toContainText("The batch and the other entry are not changed.");
  if (phone) {
    await expectTapHeight(dialog.getByRole("button", { name: "Make this entry open" }), "dialog: confirm");
    await expectTapHeight(dialog.getByRole("button", { name: "Cancel" }), "dialog: cancel");
    await expectNoSideScrollSafe(page);
  }
  await dialog.getByRole("button", { name: "Make this entry open" }).click();

  // The note is gone and the entry is open again.
  await expect(page.getByText("This entry is open again. The batch stays on the other entry.")).toBeVisible({
    timeout: SLOW,
  });
  await expect(page.getByTestId("shared-batch-section")).toHaveCount(0);
  await expect(page.getByText("No batch made from this entry yet.")).toBeVisible();
  await expect(visible(page.getByRole("link", { name: "Create batch" }))).toBeVisible();
  if (phone) await checkScreen(page, "entry after release");

  // The Schedule page no longer flags either entry; the first still has its batch.
  await openSchedule(page);
  await expect(page.getByTestId("shared-batch-note")).toHaveCount(0);
  await page.goto(`/schedule/plan/${firstId}`);
  await waitForHeading(page, "First run");
  await expect(page.getByText("Batch made from this entry:")).toBeVisible({ timeout: SLOW });
}

async function expectNoSideScrollSafe(page: Page) {
  const m = await page.evaluate(() => ({
    s: document.documentElement.scrollWidth,
    c: document.documentElement.clientWidth,
  }));
  expect(m.s).toBeLessThanOrEqual(m.c);
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test("two entries on one batch are flagged and the maker keeps it on one", async ({ page }) => {
    await flow(page, false);
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  test("two entries on one batch at 375px", async ({ page }) => {
    await flow(page, true);
  });
});

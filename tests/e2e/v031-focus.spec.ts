import { test, expect } from "@playwright/test";
import { seedBatch } from "./helpers-burn";
import { addHypothesis, hypothesisCards, issueBox, openNewInvestigation } from "./helpers-candlefix";
import {
  SLOW,
  clearFiltersButton,
  createSupplier,
  expectDone,
  filterField,
  openAddSupplier,
  openBatches,
  openSuppliers,
  searchBox,
  supplierEditor,
  supplierRow,
  visible,
} from "./helpers-lots";

/**
 * v0.3.1 (M-2 and the Low focus items) in a real browser: where keyboard focus
 * lands after a side sheet closes, after a row is archived or deleted, after
 * "Clear filters" and after a hypothesis is removed.
 */

test.use({ viewport: { width: 1280, height: 800 } });

const NAME = "Focus Supply Co";

test("the supplier side sheet returns focus to its opener after Escape, Cancel and Save", async ({ page }) => {
  test.setTimeout(180_000);
  await createSupplier(page, NAME);
  await openSuppliers(page);

  const edit = supplierRow(page, NAME).getByRole("button", { name: `Edit supplier ${NAME}` });

  // Escape.
  await edit.focus();
  await page.keyboard.press("Enter");
  await expect(supplierEditor(page)).toBeVisible({ timeout: SLOW });
  await page.keyboard.press("Escape");
  await expect(supplierEditor(page)).toHaveCount(0);
  await expect(edit).toBeFocused();

  // Cancel.
  await page.keyboard.press("Enter");
  await expect(supplierEditor(page)).toBeVisible({ timeout: SLOW });
  await supplierEditor(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(supplierEditor(page)).toHaveCount(0);
  await expect(edit).toBeFocused();

  // Save.
  await page.keyboard.press("Enter");
  await expect(supplierEditor(page)).toBeVisible({ timeout: SLOW });
  await supplierEditor(page).getByLabel("Contact notes (optional)").fill("orders@example.test");
  await supplierEditor(page).getByRole("button", { name: "Save", exact: true }).click();
  await expectDone(page, "Saved.");
  await expect(supplierEditor(page)).toHaveCount(0);
  await expect(edit).toBeFocused();
});

test("adding the first supplier from the empty state leaves focus on the page's Add button", async ({ page }) => {
  await openSuppliers(page);
  await openAddSupplier(page);
  await supplierEditor(page).getByLabel("Name", { exact: true }).fill(NAME);
  await supplierEditor(page).getByRole("button", { name: "Save", exact: true }).click();
  await expectDone(page, "Added.");
  await expect(supplierEditor(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add supplier" })).toBeFocused();
});

test("archiving a row out of view and deleting a row leave focus on the page's Add button, not the body", async ({ page }) => {
  test.setTimeout(180_000);
  await createSupplier(page, NAME);
  await createSupplier(page, "Second Focus Supply");
  await openSuppliers(page);

  // Archive hides the row (archived suppliers are not shown by default).
  await supplierRow(page, NAME).getByRole("button", { name: `Archive supplier ${NAME}` }).focus();
  await page.keyboard.press("Enter");
  await expect(supplierRow(page, NAME)).toHaveCount(0, { timeout: SLOW });
  await expect(page.getByRole("button", { name: "Add supplier" })).toBeFocused();

  // Delete, confirmed from the keyboard.
  const second = "Second Focus Supply";
  await supplierRow(page, second).getByRole("button", { name: `Delete supplier ${second}` }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Delete supplier", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(supplierRow(page, second)).toHaveCount(0, { timeout: SLOW });
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add supplier" })).toBeFocused();
});

test("Clear filters moves focus to the search box and resets a part-typed date", async ({ page }) => {
  test.setTimeout(240_000);
  await seedBatch(page, { daysAgo: 3, label: "FOC-01" });
  await openBatches(page, "?q=nothing-matches-this");
  await expect(clearFiltersButton(page)).toBeVisible({ timeout: SLOW });

  // Type a date a key at a time and stop part-way: the field holds a draft the URL never sees.
  const to = filterField(page, "to");
  await to.click();
  await page.keyboard.type("1122");
  await expect(page).not.toHaveURL(/[?&]to=/);

  await clearFiltersButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(searchBox(page)).toBeFocused();
  await expect(searchBox(page)).toHaveValue("");
  await expect(filterField(page, "to")).toHaveValue("");
});

test("removing a hypothesis keeps keyboard focus in the form", async ({ page }) => {
  test.setTimeout(240_000);
  const batch = await seedBatch(page, { daysAgo: 3, label: "FOC-02" });
  await openNewInvestigation(page, batch.id);
  await issueBox(page, "frosting").check();
  await addHypothesis(page, { text: "The container was cold." });
  await addHypothesis(page, { text: "The pour was too hot." });
  await expect(hypothesisCards(page)).toHaveCount(2);

  // Remove the first of two: focus goes to the Remove button of the one that took its place.
  await visible(page.getByRole("button", { name: "Remove hypothesis 1", exact: true })).focus();
  await page.keyboard.press("Enter");
  await expect(hypothesisCards(page)).toHaveCount(1);
  await expect(visible(page.getByRole("button", { name: "Remove hypothesis 1", exact: true }))).toBeFocused();

  // Remove the last one: focus goes to "Add hypothesis".
  await page.keyboard.press("Enter");
  await expect(hypothesisCards(page)).toHaveCount(0);
  await expect(visible(page.getByRole("button", { name: "Add hypothesis" }))).toBeFocused();
});

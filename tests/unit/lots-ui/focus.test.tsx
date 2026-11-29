import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ItemsView } from "@/components/cost-items";
import { LotsView, SuppliersView } from "@/components/lots";
import { getDataLayer } from "@/lib/db";
import { MESSAGES } from "@/lib/messages";
import { clearDatabase, waitLoaded } from "./helpers";

/**
 * v0.3.1 (M-2 and the Low focus items): where keyboard focus lands after the
 * side sheets and the row actions of the supplier, lot and packaging item lists.
 * `fireEvent.click` does not move focus the way a real press does, so each test
 * focuses the control first, as a keyboard or pointer press would.
 */

const S = MESSAGES.suppliers;
const L = MESSAGES.lots;
const C = MESSAGES.costItems;

beforeEach(clearDatabase);
afterEach(() => cleanup());

const layer = () => getDataLayer();

function press(button: HTMLElement) {
  button.focus();
  fireEvent.click(button);
}

describe("suppliers: focus after the side sheet", () => {
  async function open() {
    await layer().suppliers.create({ name: "Example Supplier Co" });
    render(<SuppliersView />);
    await waitLoaded(S.loading);
    const edit = await screen.findByRole("button", { name: S.editLabel("Example Supplier Co") });
    press(edit);
    await screen.findByRole("dialog");
    return edit;
  }

  it("returns focus to the Edit button after Escape", async () => {
    const edit = await open();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it("returns focus to the Edit button after Cancel", async () => {
    const edit = await open();
    fireEvent.click(screen.getByRole("button", { name: S.cancel }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it("returns focus to the Edit button after Save", async () => {
    const edit = await open();
    fireEvent.change(screen.getByLabelText(S.nameLabel), { target: { value: "Example Supplier Ltd" } });
    fireEvent.click(screen.getByRole("button", { name: S.save }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await screen.findByRole("heading", { name: "Example Supplier Ltd" });
    await waitFor(() => expect(edit).toBeInTheDocument());
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it("returns focus to the page's Add button when the first supplier is added from the empty state", async () => {
    render(<SuppliersView />);
    await waitLoaded(S.loading);
    const emptyAdd = (await screen.findAllByRole("button", { name: S.empty.action }))[0];
    press(emptyAdd);
    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText(S.nameLabel), { target: { value: "Example Supplier Co" } });
    fireEvent.click(screen.getByRole("button", { name: S.save }));
    await screen.findByRole("heading", { name: "Example Supplier Co" });
    // The empty-state button is gone with the empty state; focus is not on the body.
    await waitFor(() => expect(screen.getByRole("button", { name: S.addSupplier })).toHaveFocus());
    expect(document.body).not.toHaveFocus();
  });
});

describe("suppliers: focus after archive and delete", () => {
  it("keeps focus on the same row's button through Archive when the row stays visible", async () => {
    await layer().suppliers.create({ name: "Example Supplier Co" });
    render(<SuppliersView />);
    await waitLoaded(S.loading);
    fireEvent.click(await screen.findByLabelText(S.showArchived));
    const archive = await screen.findByRole("button", { name: S.archiveLabel("Example Supplier Co") });
    press(archive);
    await screen.findByText(S.archivedDone, { exact: false });
    const unarchive = await screen.findByRole("button", { name: S.unarchiveLabel("Example Supplier Co") });
    expect(unarchive).toHaveFocus();
  });

  it("moves focus to the Add button when Archive hides the row", async () => {
    await layer().suppliers.create({ name: "Example Supplier Co" });
    await layer().suppliers.create({ name: "Example Supplier Two" });
    render(<SuppliersView />);
    await waitLoaded(S.loading);
    press(await screen.findByRole("button", { name: S.archiveLabel("Example Supplier Co") }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Example Supplier Co" })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: S.addSupplier })).toHaveFocus());
  });

  it("moves focus to the Add button after a confirmed delete, not to the page body", async () => {
    await layer().suppliers.create({ name: "Example Supplier Co" });
    await layer().suppliers.create({ name: "Example Supplier Two" });
    render(<SuppliersView />);
    await waitLoaded(S.loading);
    press(await screen.findByRole("button", { name: S.deleteLabel("Example Supplier Co") }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: S.deleteConfirm }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Example Supplier Co" })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: S.addSupplier })).toHaveFocus());
  });

  it("returns focus to the Delete button when the delete is cancelled", async () => {
    await layer().suppliers.create({ name: "Example Supplier Co" });
    render(<SuppliersView />);
    await waitLoaded(S.loading);
    const del = await screen.findByRole("button", { name: S.deleteLabel("Example Supplier Co") });
    press(del);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: S.cancel }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(del).toHaveFocus());
  });
});

describe("lots and packaging items: focus after the side sheet", () => {
  it("lots: returns focus to the Edit button after Escape", async () => {
    const wax = await layer().materials.create({ type: "wax", name: "Example Wax" });
    await layer().materialLots.create({ materialId: wax.id, supplierId: null, code: "LOT-TEST-001" });
    render(<LotsView initialMaterialId={null} />);
    await waitLoaded(L.loading);
    const edit = await screen.findByRole("button", { name: L.editLabel("LOT-TEST-001") });
    press(edit);
    await screen.findByRole("dialog");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it("lots: returns focus to the Edit button after Cancel", async () => {
    const wax = await layer().materials.create({ type: "wax", name: "Example Wax" });
    await layer().materialLots.create({ materialId: wax.id, supplierId: null, code: "LOT-TEST-001" });
    render(<LotsView initialMaterialId={null} />);
    await waitLoaded(L.loading);
    const edit = await screen.findByRole("button", { name: L.editLabel("LOT-TEST-001") });
    press(edit);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: L.cancel }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it("lots: moves focus to the Add button after a confirmed delete", async () => {
    const wax = await layer().materials.create({ type: "wax", name: "Example Wax" });
    await layer().materialLots.create({ materialId: wax.id, supplierId: null, code: "LOT-TEST-001" });
    await layer().materialLots.create({ materialId: wax.id, supplierId: null, code: "LOT-TEST-002" });
    render(<LotsView initialMaterialId={null} />);
    await waitLoaded(L.loading);
    press(await screen.findByRole("button", { name: L.deleteLabel("LOT-TEST-001") }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: L.deleteConfirm }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "LOT-TEST-001" })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: L.addLot })).toHaveFocus());
  });

  it("items: returns focus to the Edit button after Escape, Cancel and Save", async () => {
    await layer().costItems.create({ name: "Demo Box", unitCentavos: 1800 });
    render(<ItemsView />);
    await waitLoaded(C.loading);
    const edit = await screen.findByRole("button", { name: C.editLabel("Demo Box") });

    press(edit);
    await screen.findByRole("dialog");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(edit).toHaveFocus());

    press(edit);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: C.cancel }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(edit).toHaveFocus());

    press(edit);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: C.save }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it("items: moves focus to the Add button after a confirmed delete", async () => {
    await layer().costItems.create({ name: "Demo Box", unitCentavos: 1800 });
    await layer().costItems.create({ name: "Demo Label", unitCentavos: 300 });
    render(<ItemsView />);
    await waitLoaded(C.loading);
    press(await screen.findByRole("button", { name: C.deleteLabel("Demo Box") }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: C.deleteConfirm }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Demo Box" })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: C.addItem })).toHaveFocus());
  });
});

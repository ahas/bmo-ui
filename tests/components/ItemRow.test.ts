import { describe, expect, test } from "bun:test";

// The item row and its placeholder, read from the files that ship (`docs/components.md`, "Item rows"). What they
// look like on a screen and what a press reaches is measured in a browser (`tests/browser/item-row.test.ts`).

const url = new URL("../../app/components/", import.meta.url);
const row = await Bun.file(new URL("ItemRow.vue", url)).text();
const skeleton = await Bun.file(new URL("ItemRowSkeleton.vue", url)).text();

const COLUMNS = "grid-cols-[1.5rem_minmax(0,1fr)]";

describe("an item's row", () => {
  test("names itself for the screen that draws it", () => {
    expect(row).toContain("data-item-row");
  });

  test("keeps no words of its own", () => {
    expect(row).not.toContain("$t(");
    expect(row).not.toContain("useI18n");
  });

  test("takes the host's parts and answers a press by the item's id", () => {
    for (const slot of ["lead", "actions", "lines", "chips"]) expect(row).toContain(`<slot name="${slot}" />`);

    expect(row).toContain("defineEmits<{ open: [id: number | string] }>()");
    expect(row).toContain("emit('open', props.id)");
  });

  test("unfolds its lines and says a hidden hit by the layer's own pieces", () => {
    expect(row).toContain('<MovingList tag="div" filling="unfolds"');
    expect(row).toContain("<SearchHit");
  });

  test("has a placeholder in the same columns", () => {
    expect(row).toContain(COLUMNS);
    expect(skeleton).toContain(COLUMNS);
  });
});

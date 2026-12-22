import { describe, expect, test } from "bun:test";

import { ORIGIN, useHarness } from "./harness";
import { touchReady } from "./touch";

import type { Page } from "playwright-core";

// The side tree drawn by a real browser (`docs/components.md`, "Choosing from a side tree"), at a desk's
// width: a node's badge stands on its label's line, and a drag of the host's kind lights the row it stands
// over where the host takes it and hands its key over on the drop. The chevron alone opens and closes a
// node, and a press on the row chooses it. Which nodes the words keep is the side-parts module's own test
// (`tests/domain/side-parts.test.ts`). Skipped where the browser build is not on the machine.

const ready = touchReady();
const TREE = "[data-choice-tree]";
const ITEM = "[role=treeitem]";
const DESK = { width: 1280, height: 800 };

const site = useHarness("choice-tree");

async function opened(): Promise<Page> {
  const page = await (await site.browser.newContext({ viewport: DESK })).newPage();

  await site.serve(page);
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector("#chosen");
  await page.waitForFunction(() => "tree" in window);

  return page;
}

interface Row {
  label: string;
  level: number;
  indent: number;
  expanded: string | null;
  selected: string | null;
  way: boolean;
}

// The rows as they stand, top to bottom: each by its label, its depth, how far its words stand in,
// whether it stands open and chosen, and whether it carries the mark of a node above the chosen one.
async function rows(page: Page, scope = TREE): Promise<Row[]> {
  return await page.$$eval(`${scope} [role=treeitem]`, (items) =>
    items.map((item) => ({
      label: item.querySelector("[data-choice-tree-row]")?.textContent ?? "",
      level: Number(item.getAttribute("aria-level")),
      indent: Number.parseFloat(getComputedStyle(item).paddingInlineStart),
      expanded: item.getAttribute("aria-expanded"),
      selected: item.getAttribute("aria-selected"),
      way: item.querySelector("[data-choice-tree-way]") !== null
    }))
  );
}

const labels = (standing: Row[]): string[] => standing.map((row) => row.label);

async function choices(page: Page): Promise<(string | number)[]> {
  return await page.evaluate(() => [...(window as unknown as { tree: { choices: (string | number)[] } }).tree.choices]);
}

// The row of a label.
function row(page: Page, label: string, scope = TREE) {
  return page.locator(`${scope} ${ITEM}`, { has: page.locator(`[data-choice-tree-row]:text-is("${label}")`) });
}

describe.skipIf(!ready)("the side tree at a desk's width", () => {
  test("draws a node's badge on its label's line, and lights the row a drag of the host's kind stands over, handing its key on the drop", async () => {
    const page = await opened();
    const line = await page.evaluate(() => {
      const label = document.querySelector('[data-choice-tree-row="number:4"]')!.getBoundingClientRect();
      const badge = document.querySelector("[data-choice-tree-badge]")!;
      const box = badge.getBoundingClientRect();

      return { text: badge.textContent?.trim(), apart: Math.abs((label.top + label.bottom) / 2 - (box.top + box.bottom) / 2), gap: box.left - label.right };
    });

    expect(line).toEqual({ text: "Desk", apart: expect.any(Number), gap: 8 });
    expect(line.apart).toBeLessThanOrEqual(1);

    // A drag event of a kind, dispatched on a row's words, and whether the tree took it.
    const drag = async (row: string, type: string, kind: "dragover" | "drop"): Promise<boolean> =>
      await page.evaluate(
        ([row, type, kind]) => {
          const data = new DataTransfer();

          data.setData(type!, "rows");

          const event = new DragEvent(kind!, { bubbles: true, cancelable: true, dataTransfer: data });

          document.querySelector(`[data-choice-tree-row="${row}"]`)!.dispatchEvent(event);

          return event.defaultPrevented;
        },
        [row, type, kind]
      );
    const litRows = async (): Promise<string[]> => await page.$$eval("[data-choice-tree-lit] [data-choice-tree-row]", (marks) => marks.map((mark) => mark.textContent ?? ""));
    const HARNESS_DRAG = "application/x-harness-rows";

    expect(await drag("number:4", HARNESS_DRAG, "dragover")).toBe(true);
    await page.waitForSelector("[data-choice-tree-lit]");
    expect(await litRows()).toEqual(["Support"]);

    // A row the host refuses, and a drag of another kind, take nothing and light nothing.
    expect(await drag("string:beacon", HARNESS_DRAG, "dragover")).toBe(false);
    await page.waitForSelector("[data-choice-tree-lit]", { state: "detached" });
    expect(await drag("number:2", "text/plain", "dragover")).toBe(false);
    expect(await litRows()).toEqual([]);

    expect(await drag("number:4", HARNESS_DRAG, "drop")).toBe(true);
    expect(await page.evaluate(() => [...(window as unknown as { tree: { drops: (string | number)[] } }).tree.drops])).toEqual([4]);
    expect(await choices(page)).toEqual([]);
    expect(await litRows()).toEqual([]);
    await page.close();
  });

  test("opens and closes a node by its chevron alone, choosing nothing, and a press on the row chooses without closing it", async () => {
    const page = await opened();

    await row(page, "Northwind").locator("[data-choice-tree-toggle]").click();
    await page.waitForFunction(() => document.querySelectorAll("[data-choice-tree] [role=treeitem]").length === 3);
    expect(labels(await rows(page))).toEqual(["Northwind", "Atlas", "Beacon"]);
    expect(await choices(page)).toEqual([]);
    expect(await page.textContent("#chosen")).toBe("3");

    await row(page, "Northwind").locator("[data-choice-tree-toggle]").click();
    await page.waitForFunction(() => document.querySelectorAll("[data-choice-tree] [role=treeitem]").length === 6);

    await row(page, "Sales").click();
    await page.waitForFunction(() => document.querySelector("#chosen")?.textContent === "2");
    expect((await rows(page)).find((one) => one.label === "Sales")).toMatchObject({ expanded: "true", selected: "true" });
    expect(await choices(page)).toEqual([2]);
    await page.close();
  });
});

import { describe, expect, test } from "bun:test";

import { ORIGIN, useHarness } from "./harness";
import { touchReady } from "./touch";

import type { Page } from "playwright-core";

// The side list drawn by a real browser (`docs/components.md`, "Choosing from a side list"). At a desk's
// width the list stands beside the body; typing narrows it to the choices whose label or line holds the
// words, the hits marked and each heading kept while a choice under it stays, and a row chosen is handed
// to the host and marked current. At a phone's width one button opens the list as a bottom drawer, which
// Back and Esc close alone. Which entries the words keep is the side-parts module's own test
// (`tests/domain/side-parts.test.ts`). Skipped where the browser build is not on the machine.

const ready = touchReady();
const LIST = "[data-choice-sidebar-list]";
const ROW = "[data-choice-sidebar-row]";
const DESK = { width: 1280, height: 800 };
const PHONE = { width: 360, height: 780 };

const site = useHarness("choice-sidebar");

async function opened(viewport: { width: number; height: number }): Promise<Page> {
  const page = await (await site.browser.newContext({ viewport, reducedMotion: "reduce" })).newPage();

  await served(page);

  return page;
}

// The harness page served on a page of the caller's.
async function served(page: Page): Promise<void> {
  await site.serve(page);
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector("#chosen");
}

// The list as it stands, top to bottom: each heading as `# words`, each row by its label.
async function listed(page: Page, scope = LIST): Promise<string[]> {
  return await page.$$eval(`${scope} [data-choice-sidebar-heading], ${scope} ${ROW}`, (parts) =>
    parts.map((part) => (part.hasAttribute("data-choice-sidebar-heading") ? `# ${part.textContent?.trim()}` : (part.querySelector("span > span")?.textContent?.trim() ?? "")))
  );
}

describe.skipIf(!ready)("the side list at a desk's width", () => {
  test("narrows to what the words find, marks the hits, keeps a heading over what stays and hands the choice over", async () => {
    const page = await opened(DESK);

    expect(await listed(page)).toEqual(["# Northwind", "Northwind", "Sales", "Field team", "# Others", "Atlas", "Beacon", "Cobalt", "Delta", "Ember", "Falcon", "Garnet", "Harbor", "Indigo"]);

    const indents = await page.$$eval(ROW, (rows) => rows.slice(0, 3).map((row) => Number.parseFloat(getComputedStyle(row).paddingInlineStart)));

    expect(indents[1]! - indents[0]!).toBe(16);
    expect(indents[2]! - indents[1]!).toBe(16);

    await page.fill("[data-choice-sidebar-search]", "sales");
    await page.waitForFunction(() => document.querySelectorAll("[data-choice-sidebar-row]").length === 2);
    expect(await listed(page)).toEqual(["# Northwind", "Sales", "Field team"]);
    expect(await page.$$eval(`${LIST} mark`, (marks) => marks.map((mark) => mark.textContent))).toEqual(["Sales", "Sales"]);

    await page.fill("[data-choice-sidebar-search]", "nobody");
    await page.waitForSelector("[data-choice-sidebar-empty]");
    expect(await page.textContent("[data-choice-sidebar-empty]")).toBe("Nothing found");

    await page.fill("[data-choice-sidebar-search]", "");
    await page.click(`${ROW}[data-choice-sidebar-row="12"]`);
    await page.waitForFunction(() => document.querySelector("#chosen")?.textContent === "12");
    expect(await page.getAttribute(`${ROW}[data-choice-sidebar-row="12"]`, "aria-current")).toBe("page");
    expect(await page.getAttribute(`${ROW}[data-choice-sidebar-row="1"]`, "aria-current")).toBeNull();
    await page.close();
  });
});

describe.skipIf(!ready)("the side list at a phone's width", () => {
  test("closes its drawer on Back and on Esc alone, the page and the choice standing as they were", async () => {
    const page = await opened(PHONE);
    const address = page.url();

    await page.waitForSelector("[data-choice-sidebar-open]");

    for (const close of [() => page.goBack(), () => page.keyboard.press("Escape")]) {
      await page.click("[data-choice-sidebar-open]");
      await page.waitForSelector(`[role=dialog] ${LIST}`);
      await close();
      await page.waitForFunction(() => document.querySelector("[role=dialog]") === null);
      expect(page.url()).toBe(address);
      expect(await page.textContent("#chosen")).toBe("1");
      expect(await page.textContent("[data-choice-sidebar-open]")).toBe("Northwind");
    }

    await page.close();
  });
});

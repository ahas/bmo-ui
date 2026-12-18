import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright-core";

import { BROWSER_HOOK_MS, centreOf, inkCentreOf, openTouch, touchReady } from "./touch";

import type { Browser, Page } from "playwright-core";

// The side list drawn by a real browser (`docs/components.md`, "Choosing from a side list"). At a desk's
// width the list stands beside the body behind a one-pixel splitter, its head as tall as a tab row; typing
// narrows it to the choices whose label or line holds the words, the hits marked and each heading kept
// while a choice under it stays, a tree's rows standing in by their depth; a row chosen is handed to the
// host and marked current, and the line under the column names of a table heading the body runs on from
// the line under the list's head. Where the list is too narrow for a box its search folds to a button that
// drops the field. At a phone's width the body fills the screen and one button carrying the chosen
// label opens the list as a bottom drawer, which closes as a row is chosen; the button stands in a row of
// its own unless the body places it in its own toolbar row, and draws nothing there at a desk's width. Unread entries stand as a
// skeleton, a failed read says why with a refresh handed to the host, and a list laid aside leaves the body
// alone, the same body standing as the list goes and comes back. Which entries the words keep is the
// side-parts module's own test (`tests/domain/side-parts.test.ts`). Skipped where the browser build is not on
// the machine.

const ready = touchReady();
const ROOT = new URL("../../", import.meta.url).pathname;
const ORIGIN = "http://page.test";
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="/choice-sidebar-harness.js" defer></script></head><body><div id="page" style="isolation:isolate"></div></body></html>`;

const LIST = "[data-choice-sidebar-list]";
const ROW = "[data-choice-sidebar-row]";
const DESK = { width: 1280, height: 800 };
const PHONE = { width: 360, height: 780 };
// A desk's width and a phone's so narrow that the head leaves the search less room than a box needs.
const NARROW_DESK = { width: 900, height: 800 };
const NARROW_PHONE = { width: 300, height: 700 };
const SEARCH = "[data-choice-sidebar-search]";
const SEARCH_BUTTON = 'button[aria-label="Search Organisations"]';

let out = "";
let script = "";
let browser: Browser;

beforeAll(async () => {
  if (!ready) return;

  out = mkdtempSync(join(tmpdir(), "bmo-ui-choice-sidebar-"));

  const built = Bun.spawnSync(["bun", "x", "vite", "build", "--config", "tests/browser/choice-sidebar-harness.config.ts", "--outDir", out, "--logLevel", "error"], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: "production", VITE_CONFIG_NATIVE_IGNORE_WARNING: "true" }
  });

  if (built.exitCode !== 0) throw new Error(`the harness build failed: ${built.stderr.toString()}`);

  script = await Bun.file(join(out, "choice-sidebar-harness.js")).text();
  browser = await chromium.launch();
}, BROWSER_HOOK_MS);

afterAll(async () => {
  await browser?.close();

  if (out !== "") rmSync(out, { recursive: true, force: true });
});

async function opened(viewport: { width: number; height: number }): Promise<Page> {
  const page = await (await browser.newContext({ viewport, reducedMotion: "reduce" })).newPage();

  await served(page);

  return page;
}

// The harness page served on a page of the caller's.
async function served(page: Page): Promise<void> {
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;

    if (path === "/choice-sidebar-harness.js") return route.fulfill({ contentType: "text/javascript", body: script });
    if (path === "/") return route.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });

    return route.fulfill({ status: 404, body: "" });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector("#chosen");
  await page.waitForFunction(() => "sidebar" in window);
}

// The list as it stands, top to bottom: each heading as `# words`, each row by its label.
async function listed(page: Page, scope = LIST): Promise<string[]> {
  return await page.$$eval(`${scope} [data-choice-sidebar-heading], ${scope} ${ROW}`, (parts) =>
    parts.map((part) => (part.hasAttribute("data-choice-sidebar-heading") ? `# ${part.textContent?.trim()}` : (part.querySelector("span > span")?.textContent?.trim() ?? "")))
  );
}

async function setState(page: Page, change: Record<string, unknown>): Promise<void> {
  await page.evaluate((next) => Object.assign((window as unknown as { sidebar: Record<string, unknown> }).sidebar, next), change);
}

describe.skipIf(!ready)("the side list at a desk's width", () => {
  test("stands beside the body behind a one-pixel splitter, its head as tall as a tab row", async () => {
    const page = await opened(DESK);
    const sizes = await page.evaluate(() => {
      const list = document.querySelector("[data-choice-sidebar-list]")!.getBoundingClientRect();
      const body = document.querySelector("[data-choice-sidebar-body]")!.getBoundingClientRect();
      const head = document.querySelector("[data-choice-sidebar-list]")!.firstElementChild!.getBoundingClientRect();
      const handle = document.querySelector("[data-choice-sidebar] [data-orientation=horizontal][role=separator], [data-choice-sidebar] [role=separator]")!.getBoundingClientRect();

      return { listLeft: list.left, listRight: list.right, bodyLeft: body.left, bodyRight: body.right, head: head.height, handle: handle.width };
    });

    expect(sizes.listLeft).toBe(0);
    expect(sizes.handle).toBe(1);
    expect(sizes.bodyLeft).toBe(sizes.listRight + 1);
    expect(sizes.bodyRight).toBe(DESK.width);
    expect(sizes.listRight / DESK.width).toBeGreaterThan(0.18);
    expect(sizes.listRight / DESK.width).toBeLessThan(0.4);
    expect(sizes.head).toBe(48);
    expect(await page.locator("[data-choice-sidebar-open]").count()).toBe(0);
    expect(await page.getByLabel("Search Organisations").count()).toBe(1);

    // The search box and the rows' words start on one line, and the rows scroll on the list's own edge.
    const edges = await page.evaluate(() => {
      const list = document.querySelector("[data-choice-sidebar-list]")!;
      const search = document.querySelector("[data-choice-sidebar-search]")!.parentElement!.getBoundingClientRect();
      const words = document.querySelector('[data-choice-sidebar-row="1"] span')!.getBoundingClientRect();
      const scroller = list.lastElementChild!.getBoundingClientRect();
      const box = list.getBoundingClientRect();

      return { search: search.left, words: words.left, scrollerLeft: scroller.left, scrollerRight: scroller.right, listLeft: box.left, listRight: box.right };
    });

    expect(edges.words).toBe(edges.search);
    expect([edges.scrollerLeft, edges.scrollerRight]).toEqual([edges.listLeft, edges.listRight]);
    await page.close();
  });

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

    // The line stands in the middle of the list its rows would fill (`docs/components.md`, "An empty place").
    const [list, words] = await Promise.all([centreOf(page, LIST), inkCentreOf(page, "[data-choice-sidebar-empty]")]);
    expect(words).toBeCloseTo(list.x, 0);

    await page.fill("[data-choice-sidebar-search]", "");
    await page.click(`${ROW}[data-choice-sidebar-row="12"]`);
    await page.waitForFunction(() => document.querySelector("#chosen")?.textContent === "12");
    expect(await page.getAttribute(`${ROW}[data-choice-sidebar-row="12"]`, "aria-current")).toBe("page");
    expect(await page.getAttribute(`${ROW}[data-choice-sidebar-row="1"]`, "aria-current")).toBeNull();
    await page.close();
  });

  test("stands a skeleton while unread, says why a read failed with a refresh for the host, and leaves the body alone when laid aside", async () => {
    const page = await opened(DESK);

    await setState(page, { entries: null });
    await page.waitForSelector(`${LIST} [aria-busy=true]`);

    await setState(page, { failure: "The list could not be read" });
    await page.waitForSelector("[data-choice-sidebar-failure]");
    expect(await page.textContent("[data-choice-sidebar-failure]")).toContain("The list could not be read");
    await page.click("[data-choice-sidebar-failure] button");
    expect(await page.evaluate(() => (window as unknown as { sidebar: { retries: number } }).sidebar.retries)).toBe(1);

    // The body drawn before the list is laid aside is the one standing after it, and after it comes back.
    await page.evaluate(() => ((document.querySelector("#chosen") as HTMLElement & { kept?: boolean }).kept = true));
    await setState(page, { listed: false });
    await page.waitForFunction(() => document.querySelector("[data-choice-sidebar-list]") === null);
    expect(await page.locator("#chosen").isVisible()).toBe(true);
    expect(await page.locator("[data-choice-sidebar] [role=separator]").count()).toBe(0);
    expect(await page.$eval("[data-choice-sidebar-body]", (body) => body.getBoundingClientRect().width)).toBe(DESK.width);
    await setState(page, { listed: true });
    await page.waitForSelector("[data-choice-sidebar-list]");
    expect(await page.$eval("#chosen", (body) => (body as HTMLElement & { kept?: boolean }).kept === true)).toBe(true);
    await page.close();
  });
});

// What the search's button is drawn over, which changes as it is marked.
async function buttonGround(page: Page): Promise<string> {
  return await page.$eval(SEARCH_BUTTON, (button) => getComputedStyle(button).backgroundColor);
}

describe.skipIf(!ready)("the side list's search where its room is short", () => {
  test("stands as a button that drops the field focused, and keeps the words as it closes, the button marked while they narrow", async () => {
    const page = await opened(NARROW_DESK);
    const away = () => page.mouse.move(NARROW_DESK.width - 1, NARROW_DESK.height - 1);
    const closed = () => page.waitForFunction(() => document.querySelector("[data-choice-sidebar-search]") === null);

    await page.waitForSelector(`${LIST} ${SEARCH_BUTTON}`);
    expect(await page.locator(SEARCH).count()).toBe(0);

    const plain = await buttonGround(page);

    await page.click(SEARCH_BUTTON);
    await page.waitForFunction(() => document.activeElement?.matches("[data-choice-sidebar-search]"));

    const field = await page.$eval(SEARCH, (input) => {
      const box = input.getBoundingClientRect();

      return { width: box.width, left: box.left, right: box.right };
    });

    expect(field.width).toBeGreaterThanOrEqual(288);
    expect(field.left).toBeGreaterThanOrEqual(0);
    expect(field.right).toBeLessThanOrEqual(NARROW_DESK.width);

    await page.keyboard.type("sales");
    await page.waitForFunction(() => document.querySelectorAll("[data-choice-sidebar-row]").length === 2);
    await page.keyboard.press("Escape");
    await closed();
    await away();
    expect(await listed(page)).toEqual(["# Northwind", "Sales", "Field team"]);
    expect(await buttonGround(page)).not.toBe(plain);

    await page.click(SEARCH_BUTTON);
    expect(await page.inputValue(SEARCH)).toBe("sales");
    await page.fill(SEARCH, "");
    await page.keyboard.press("Escape");
    await closed();
    await away();
    expect(await buttonGround(page)).toBe(plain);
    await page.close();
  });

  test("leaves a phone's drawer its box, and folds it in a narrower one, where the field closes alone", async () => {
    const page = await opened(PHONE);

    await page.click("[data-choice-sidebar-open]");
    await page.waitForSelector(`[role=dialog] ${SEARCH}`);
    expect(await page.locator(`[role=dialog] ${SEARCH_BUTTON}`).count()).toBe(0);

    await page.setViewportSize(NARROW_PHONE);
    await page.waitForSelector(`[role=dialog] ${SEARCH_BUTTON}`);
    await page.click(SEARCH_BUTTON);
    await page.waitForFunction(() => document.activeElement?.matches("[data-choice-sidebar-search]"));

    const field = await page.$eval(SEARCH, (input) => {
      const box = input.getBoundingClientRect();

      return { left: box.left, right: box.right };
    });

    expect(field.left).toBeGreaterThanOrEqual(0);
    expect(field.right).toBeLessThanOrEqual(NARROW_PHONE.width);

    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("[data-choice-sidebar-search]") === null);
    expect(await page.locator(`[role=dialog] ${LIST}`).count()).toBe(1);
    await page.close();
  });
});

// Where the line under the list's head and the line under the column names heading the body each
// stand, as the top and the bottom of the pixel row each takes: the head's line is drawn over the
// head's last pixel, and the names' line is the separator row under them. Null for a line not standing.
async function headLines(page: Page): Promise<{ list: number[] | null; names: number[] | null; namesHeight: number }> {
  return await page.evaluate(() => {
    const head = document.querySelector("[data-choice-sidebar-list]")?.firstElementChild?.getBoundingClientRect();
    const thead = document.querySelector("[data-choice-sidebar-body] thead")!;
    const line = thead.lastElementChild!.getBoundingClientRect();

    return { list: head ? [head.bottom - 1, head.bottom] : null, names: line.height === 1 ? [line.top, line.bottom] : null, namesHeight: thead.firstElementChild!.getBoundingClientRect().height };
  });
}

describe.skipIf(!ready)("the side list beside a table heading its body", () => {
  test("meets the line under the column names in one line, the placeholder's as the table's, and with no list beside it the names keep their own height", async () => {
    const page = await opened(DESK);

    for (const body of ["table", "skeleton"]) {
      await setState(page, { body });
      await page.waitForSelector(`[data-choice-sidebar-body] ${body === "table" ? "[data-slot=separator]" : "[aria-busy=true] thead"}`);

      const lines = await headLines(page);

      expect(lines.names).toEqual(lines.list);
    }

    await setState(page, { body: "table", listed: false });
    await page.waitForFunction(() => document.querySelector("[data-choice-sidebar-list]") === null);
    expect((await headLines(page)).namesHeight).toBe(36);
    await page.close();
  });

  test("leaves the column names their own height on a phone, where no list stands beside the body", async () => {
    const page = await opened(PHONE);

    await setState(page, { body: "table" });
    await page.waitForSelector("[data-choice-sidebar-body] [data-slot=separator]");
    expect((await headLines(page)).namesHeight).toBe(36);
    await page.close();
  });
});

describe.skipIf(!ready)("the side list at a phone's width", () => {
  test("leaves the body the screen and opens the list from one button carrying the chosen label, closing as a row is chosen", async () => {
    const page = await opened(PHONE);

    await page.waitForSelector("[data-choice-sidebar-open]");
    expect(await page.locator(LIST).count()).toBe(0);
    expect(await page.textContent("[data-choice-sidebar-open]")).toBe("Northwind");

    const body = await page.$eval("[data-choice-sidebar-body]", (element) => element.getBoundingClientRect().width);

    expect(body).toBe(PHONE.width);

    await page.click("[data-choice-sidebar-open]");
    await page.waitForSelector(`[role=dialog] ${LIST}`);
    expect(await listed(page, `[role=dialog] ${LIST}`)).toContain("Indigo");

    await page.fill("[role=dialog] [data-choice-sidebar-search]", "garn");
    await page.waitForFunction(() => document.querySelectorAll("[role=dialog] [data-choice-sidebar-row]").length === 1);
    await page.click(`[role=dialog] ${ROW}[data-choice-sidebar-row="16"]`);
    await page.waitForFunction(() => document.querySelector("[role=dialog]") === null);
    expect(await page.textContent("#chosen")).toBe("16");
    expect(await page.textContent("[data-choice-sidebar-open]")).toBe("Garnet");
    await page.close();
  });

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

  test("stands its button in a row of its own by default, and in the body's toolbar row where the body places it, with no row of its own", async () => {
    const page = await opened(PHONE);
    // The body's rows top to bottom, each by its height and whether it holds the button, then where the
    // words under them start.
    const rowsOfBody = (): Promise<{ rows: { height: number; opener: boolean; toolbar: boolean }[]; words: number }> =>
      page.$eval("[data-choice-sidebar-body]", (body) => {
        const top = body.getBoundingClientRect().top;
        const rows = Array.from(body.children)
          .filter((child) => child.id !== "chosen")
          .map((child) => ({ height: child.getBoundingClientRect().height, opener: child.querySelector("[data-choice-sidebar-open]") !== null, toolbar: child.hasAttribute("data-toolbar") }));

        return { rows, words: body.querySelector("#chosen")!.getBoundingClientRect().top - top };
      });

    await page.waitForSelector("[data-choice-sidebar-open]");
    expect(await rowsOfBody()).toEqual({ rows: [{ height: 48, opener: true, toolbar: false }], words: 48 });

    await setState(page, { openerInBody: true });
    await page.waitForSelector("[data-toolbar] [data-choice-sidebar-open]");
    expect(await rowsOfBody()).toEqual({ rows: [{ height: 48, opener: true, toolbar: true }], words: 48 });
    expect(await page.locator("[data-choice-sidebar-open]").count()).toBe(1);

    await page.click("[data-choice-sidebar-open]");
    await page.waitForSelector(`[role=dialog] ${LIST}`);
    await page.click(`[role=dialog] ${ROW}[data-choice-sidebar-row="16"]`);
    await page.waitForFunction(() => document.querySelector("[role=dialog]") === null);
    expect(await page.textContent("[data-toolbar] [data-choice-sidebar-open]")).toBe("Garnet");

    // Beside the list at a desk's width the placed button draws nothing, and the toolbar stands on.
    await page.setViewportSize(DESK);
    await page.waitForSelector(LIST);
    expect(await page.locator("[data-choice-sidebar-open]").count()).toBe(0);
    expect(await page.locator("[data-toolbar] [data-filter]").count()).toBe(1);
    await page.close();
  });
});

// Where a row's words end and where its menu stands, and the row's own box, each by its edges.
async function rowParts(page: Page, scope: string, value: number): Promise<{ wordsRight: number; menuLeft: number; menuRight: number; rowLeft: number; rowRight: number }> {
  return await page.$eval(`${scope} [data-choice-sidebar-row="${value}"]`, (row) => {
    const entry = row.parentElement!;
    const words = row.querySelector("span")!.getBoundingClientRect();
    const menu = entry.querySelector("[data-row-menu]")!.getBoundingClientRect();
    const box = row.getBoundingClientRect();

    return { wordsRight: words.right, menuLeft: menu.left, menuRight: menu.right, rowLeft: box.left, rowRight: box.right };
  });
}

describe.skipIf(!ready)("a row's trailing place", () => {
  test("stands the host's menu at the row's end past its words, chooses nothing when pressed, and hands its item over", async () => {
    const page = await opened(DESK);

    await setState(page, { trailing: true });
    await page.waitForSelector(`${LIST} [data-row-menu="12"]`);

    const parts = await rowParts(page, LIST, 12);

    expect(parts.menuRight).toBe(parts.rowRight - 4);
    expect(parts.wordsRight).toBeLessThanOrEqual(parts.menuLeft);
    expect(await page.$$eval(`${LIST} [data-row-menu]`, (menus) => menus.length)).toBe(12);

    // The search and the rows' words still start on one line.
    const edges = await page.evaluate(() => ({
      search: document.querySelector("[data-choice-sidebar-search]")!.parentElement!.getBoundingClientRect().left,
      words: document.querySelector('[data-choice-sidebar-row="1"] span')!.getBoundingClientRect().left
    }));

    expect(edges.words).toBe(edges.search);

    await page.click(`${LIST} [data-row-menu="12"]`);
    await page.click("[role=menuitem]:has-text('Done')");
    await page.waitForFunction(() => (window as unknown as { sidebar: { set: string } }).sidebar.set === "12:Done");
    expect(await page.textContent("#chosen")).toBe("1");
    await page.close();
  });

  test("opens its menu over the phone's drawer, every item taking its press, the drawer and the choice standing", async () => {
    const page = await opened(PHONE);

    await setState(page, { trailing: true });
    await page.waitForSelector("[data-choice-sidebar-open]");
    await page.click("[data-choice-sidebar-open]");
    await page.waitForSelector(`[role=dialog] [data-row-menu="13"]`);
    await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"));

    const parts = await rowParts(page, "[role=dialog]", 13);

    expect(parts.menuRight).toBe(parts.rowRight - 4);
    expect(parts.wordsRight).toBeLessThanOrEqual(parts.menuLeft);

    await page.click(`[role=dialog] [data-row-menu="13"]`);
    await page.waitForSelector("[role=menu]");

    // What a press at the centre of each item lands on is the item itself, not the drawer under it.
    const hits = await page.$$eval("[role=menuitem]", (items) =>
      items.map((item) => {
        const box = item.getBoundingClientRect();

        return item.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
      })
    );

    expect(hits).toEqual([true, true]);

    await page.click("[role=menuitem]:has-text('Open')");
    await page.waitForFunction(() => (window as unknown as { sidebar: { set: string } }).sidebar.set === "13:Open");
    expect(await page.locator(`[role=dialog] ${LIST}`).count()).toBe(1);
    expect(await page.textContent("#chosen")).toBe("1");

    // Back takes the menu off alone, the drawer standing under it.
    await page.click(`[role=dialog] [data-row-menu="13"]`);
    await page.waitForSelector("[role=menu]");
    await page.goBack();
    await page.waitForFunction(() => document.querySelector("[role=menu]") === null);
    expect(await page.locator(`[role=dialog] ${LIST}`).count()).toBe(1);
    await page.close();
  });
});

describe.skipIf(!ready)("the side list under a finger", () => {
  test("opens its drawer from a tap on the button and closes it on a tap on a row, the row chosen", async () => {
    const touch = await openTouch({ device: "Galaxy S24", reducedMotion: "reduce" });

    try {
      await served(touch.page);
      await touch.page.waitForSelector("[data-choice-sidebar-open]");
      await touch.tap(await centreOf(touch.page, "[data-choice-sidebar-open]"));
      await touch.page.waitForSelector(`[role=dialog] ${ROW}[data-choice-sidebar-row="13"]`);
      // The drawer is tapped once it has risen and stands still, as a finger meets it.
      await touch.page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"));
      await touch.tap(await centreOf(touch.page, `[role=dialog] ${ROW}[data-choice-sidebar-row="13"]`));
      await touch.page.waitForFunction(() => document.querySelector("[role=dialog]") === null);
      expect(await touch.page.textContent("#chosen")).toBe("13");
      expect(await touch.page.textContent("[data-choice-sidebar-open]")).toBe("Delta");
    } finally {
      await touch.close();
    }
  }, BROWSER_HOOK_MS);

  test("opens a row's menu in the drawer from a tap and takes a tap on its item, the drawer and the choice standing", async () => {
    const touch = await openTouch({ device: "Galaxy S24", reducedMotion: "reduce" });
    const still = () => touch.page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"));

    try {
      await served(touch.page);
      await setState(touch.page, { trailing: true });
      await touch.page.waitForSelector("[data-choice-sidebar-open]");
      await touch.tap(await centreOf(touch.page, "[data-choice-sidebar-open]"));
      await touch.page.waitForSelector(`[role=dialog] [data-row-menu="13"]`);
      await still();
      await touch.tap(await centreOf(touch.page, `[role=dialog] [data-row-menu="13"]`));
      await touch.page.waitForSelector("[role=menuitem]");
      await still();
      await touch.tap(await centreOf(touch.page, "[role=menuitem]:last-child"));
      await touch.page.waitForFunction(() => (window as unknown as { sidebar: { set: string } }).sidebar.set === "13:Done");
      expect(await touch.page.locator(`[role=dialog] ${LIST}`).count()).toBe(1);
      expect(await touch.page.textContent("#chosen")).toBe("1");
    } finally {
      await touch.close();
    }
  }, BROWSER_HOOK_MS);
});

describe.skipIf(!ready)("the screen's dialog opened from the side list's drawer", () => {
  // The dialog was set up with the page, ahead of the drawer the add stands in, and still takes
  // every press: its field is typed into, its select's list and its button's tooltip stand over it,
  // its save and its cancel are pressed, and the drawer under it is pressed again once it has gone.
  test("takes every press meant for it, and leaves the drawer to be pressed once it goes", async () => {
    const page = await opened(PHONE);
    const DIALOG = "[role=dialog]:has([data-dialog-name])";
    // What the browser draws on top at the centre of the element the selector finds.
    const onTop = (selector: string, inside: string): Promise<boolean> =>
      page.$eval(
        selector,
        (element, inside) => {
          const box = element.getBoundingClientRect();

          return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest(inside) !== null;
        },
        inside
      );

    await page.waitForSelector("[data-choice-sidebar-open]");
    await page.click("[data-choice-sidebar-open]");
    await page.waitForSelector(`[role=dialog] ${LIST}`);
    await page.click("[role=dialog] [data-add]", { timeout: 2000 });
    await page.waitForSelector(`${DIALOG} [data-dialog-save]`);
    await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running"));

    await page.click(`${DIALOG} [data-dialog-name]`, { timeout: 2000 });
    await page.keyboard.type("Orion");
    expect(await page.inputValue(`${DIALOG} [data-dialog-name]`)).toBe("Orion");

    await page.click(`${DIALOG} [data-dialog-kind]`, { timeout: 2000 });
    await page.waitForSelector("[role=listbox] [role=option]");
    expect(await onTop("[role=option]:has-text('Team')", "[role=listbox]")).toBe(true);
    await page.click("[role=option]:has-text('Team')", { timeout: 2000 });
    await page.waitForFunction(() => document.querySelector("[role=listbox]") === null);

    await page.hover(`${DIALOG} [data-dialog-clear]`, { timeout: 2000 });
    await page.waitForSelector("[role=tooltip]");
    expect(await onTop("[data-reka-popper-content-wrapper]:has([role=tooltip])", "[data-reka-popper-content-wrapper]")).toBe(true);

    await page.click(`${DIALOG} [data-dialog-save]`, { timeout: 2000 });
    await page.waitForFunction(() => document.querySelector("[role=dialog]:has([data-dialog-name])") === null);
    expect(await page.getAttribute("#chosen", "data-saved")).toBe("Team Orion");

    await page.click(`[role=dialog] ${ROW}[data-choice-sidebar-row="16"]`, { timeout: 2000 });
    await page.waitForFunction(() => document.querySelector("[role=dialog]") === null);
    expect(await page.textContent("#chosen")).toBe("16");

    await page.click("[data-choice-sidebar-open]");
    await page.waitForSelector(`[role=dialog] ${LIST}`);
    await page.click("[role=dialog] [data-add]", { timeout: 2000 });
    await page.waitForSelector(`${DIALOG} [data-dialog-cancel]`);
    await page.click(`${DIALOG} [data-dialog-cancel]`, { timeout: 2000 });
    await page.waitForFunction(() => document.querySelector("[role=dialog]:has([data-dialog-name])") === null);
    expect(await page.locator(`[role=dialog] ${LIST}`).count()).toBe(1);
    await page.close();
  }, BROWSER_HOOK_MS);
});

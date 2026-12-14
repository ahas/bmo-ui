import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright-core";

import { BROWSER_HOOK_MS, touchReady } from "./touch";

import type { Browser, BrowserContext, Page } from "playwright-core";

// The item row drawn by a real browser at a desktop's width and a phone's (`docs/components.md`, "Item rows"): its
// placeholder stands at its height, a title longer than the screen wraps inside the row, the number takes a line of
// its own on a phone, the host's action stands centred on the title's first line and takes its own press, the
// keyboard's focus rings the whole row, the row takes a ground while pressed, and a line that comes under the title grows the row and goes again. Skipped
// where the browser build is not on the machine.

const ready = touchReady();
const ROOT = new URL("../../", import.meta.url).pathname;
const ORIGIN = "http://page.test";
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="/item-row-harness.js" defer></script></head><body><div id="page" style="isolation:isolate"></div></body></html>`;

const PLAIN = '[data-todo-id="12"]';
const FULL = '[data-todo-id="4821"]';

const WIDTHS = [
  { name: "a desktop's width", width: 1280, height: 720, phone: false },
  { name: "a phone's width", width: 360, height: 780, phone: true }
];

let out = "";
let script = "";
let browser: Browser;

beforeAll(async () => {
  if (!ready) return;

  out = mkdtempSync(join(tmpdir(), "bmo-ui-item-row-"));

  const built = Bun.spawnSync(["bun", "x", "vite", "build", "--config", "tests/browser/item-row-harness.config.ts", "--outDir", out, "--logLevel", "error"], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: "production", VITE_CONFIG_NATIVE_IGNORE_WARNING: "true" }
  });

  if (built.exitCode !== 0) throw new Error(`the harness build failed: ${built.stderr.toString()}`);

  script = await Bun.file(join(out, "item-row-harness.js")).text();
  browser = await chromium.launch();
}, BROWSER_HOOK_MS);

afterAll(async () => {
  await browser?.close();

  if (out !== "") rmSync(out, { recursive: true, force: true });
});

async function open(width: (typeof WIDTHS)[number]): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: { width: width.width, height: width.height }, hasTouch: width.phone, isMobile: width.phone, reducedMotion: "reduce" });
  const page = await context.newPage();

  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;

    if (path === "/item-row-harness.js") return route.fulfill({ contentType: "text/javascript", body: script });
    if (path === "/") return route.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });

    return route.fulfill({ status: 404, body: "" });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector("#placeholder");
  // A row is measured once a frame has settled which rows are near: until then it stands at its reserved height.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  return { context, page };
}

async function box(page: Page, selector: string): Promise<{ top: number; bottom: number; left: number; right: number; width: number; height: number }> {
  return await page.$eval(selector, (element) => {
    const rect = element.getBoundingClientRect();

    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width, height: rect.height };
  });
}

const pressed = (page: Page) => page.evaluate(() => (window as unknown as { pressed: string[] }).pressed.splice(0));

describe.skipIf(!ready)("an item's row", () => {
  for (const width of WIDTHS) {
    test(`at ${width.name}`, async () => {
      const { context, page } = await open(width);
      const press = (selector: string) => (width.phone ? page.tap(selector) : page.click(selector));

      try {
        // The placeholder is the row holding chips, so nothing moves as the row lands.
        expect((await box(page, "#placeholder")).height).toBe((await box(page, PLAIN)).height);
        expect((await box(page, `${FULL} > div:first-child`)).width).toBe(24);

        const row = await box(page, FULL);
        const number = await box(page, `${FULL} button > span > span:first-child`);
        const title = await box(page, `${FULL} button > span > span:last-child`);
        const chevron = await box(page, `${FULL} button > span + *`);

        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width.width);
        expect(title.right).toBeLessThanOrEqual(chevron.left);
        expect(chevron.right).toBeLessThanOrEqual(row.right);

        if (width.phone) expect(number.bottom).toBeLessThanOrEqual(title.top);
        else expect(number.top).toBe(title.top);

        // The action is centred on the first line, as far from the row's end as from its top.
        const action = await box(page, "#remove");

        expect(Math.abs((action.top + action.bottom) / 2 - (number.top + 10))).toBeLessThanOrEqual(0.5);
        expect(row.right - action.right).toBe(action.top - row.top);

        // The row answers a press at either width: a finger has no hover to answer it.
        const ground = () => page.$eval(FULL, (element) => getComputedStyle(element).backgroundColor);
        const rest = await ground();

        await page.mouse.move(title.left + 1, title.top + 1);
        await page.mouse.down();
        await page.waitForFunction(([selector, was]) => getComputedStyle(document.querySelector(selector as string)!).backgroundColor !== was, [FULL, rest]);
        await page.mouse.move(1, 1);
        await page.mouse.up();
        expect(await pressed(page)).toEqual([]);

        await press(`${FULL} button > span`);
        expect(await pressed(page)).toEqual(["open:4821"]);
        await press("#remove");
        expect(await pressed(page)).toEqual(["remove"]);

        await page.evaluate(() => (window as unknown as { wait: (on: boolean) => void }).wait(true));
        await page.waitForFunction(([selector, height]) => document.querySelector(selector as string)!.getBoundingClientRect().height === height, [FULL, row.height + 24]);
        await page.evaluate(() => (window as unknown as { wait: (on: boolean) => void }).wait(false));
        await page.waitForFunction(([selector, height]) => document.querySelector(selector as string)!.getBoundingClientRect().height === height, [FULL, row.height]);
      } finally {
        await context.close();
      }
    }, BROWSER_HOOK_MS);
  }

  test("rings the whole row when the keyboard reaches it", async () => {
    const { context, page } = await open(WIDTHS[0]!);

    try {
      await page.keyboard.press("Tab");

      const ring = await page.$eval(`${PLAIN} button`, (element) => {
        const after = getComputedStyle(element, "::after");

        return { focused: element === document.activeElement, position: after.position, inset: [after.top, after.right, after.bottom, after.left], style: after.outlineStyle, width: after.outlineWidth };
      });

      expect(ring).toEqual({ focused: true, position: "absolute", inset: ["0px", "0px", "0px", "0px"], style: "solid", width: "2px" });
    } finally {
      await context.close();
    }
  }, BROWSER_HOOK_MS);
});

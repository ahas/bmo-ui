import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright-core";

import { BROWSER_HOOK_MS, openTouch, touchReady } from "./touch";

import type { Browser, Page } from "playwright-core";

// The shared splitter drawn and dragged by a real browser (`docs/components.md`, "Parting two
// regions"). The shared handle and the component library's splitter wearing the shared style draw one
// line in the border colour on one pixel of the layout, with an eight-pixel grab room over the regions'
// edges and the resize cursor; the line keeps its colour under a resting pointer and takes the accent
// while dragged, in the light theme and the dark; the keyboard's focus fills the grab room and draws no
// ring, and a mouse press gives no focus. A mouse drag follows the pointer over a frame and ends where
// the button is let go, over the frame too, for the shared handle and the library's splitter alike; a
// finger drags it over a wider grab room, and the arrow keys step it along its travel. Skipped where the browser build is not
// on the machine.

const ready = touchReady();
const ROOT = new URL("../../", import.meta.url).pathname;
const ORIGIN = "http://page.test";
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="/split-handle-harness.js" defer></script></head><body><div id="page"></div></body></html>`;

const OWN = "[data-band=own] [role=separator]";
const LIBRARY = "[data-band=library] [role=separator]";
const STACKED = "[data-band=stacked] [role=separator]";
const DESK = { width: 1280, height: 900 };

let out = "";
let script = "";
let browser: Browser;

beforeAll(async () => {
  if (!ready) return;

  out = mkdtempSync(join(tmpdir(), "bmo-ui-split-handle-"));

  const built = Bun.spawnSync(["bun", "x", "vite", "build", "--config", "tests/browser/split-handle-harness.config.ts", "--outDir", out, "--logLevel", "error"], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: "production", VITE_CONFIG_NATIVE_IGNORE_WARNING: "true" }
  });

  if (built.exitCode !== 0) throw new Error(`the harness build failed: ${built.stderr.toString()}`);

  script = await Bun.file(join(out, "split-handle-harness.js")).text();
  browser = await chromium.launch();
}, BROWSER_HOOK_MS);

afterAll(async () => {
  await browser?.close();

  if (out !== "") rmSync(out, { recursive: true, force: true });
});

// The harness page served on a page of the caller's.
async function served(page: Page): Promise<void> {
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;

    if (path === "/split-handle-harness.js") return route.fulfill({ contentType: "text/javascript", body: script });
    if (path === "/") return route.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });

    return route.fulfill({ status: 404, body: "" });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForFunction(() => "split" in window && document.querySelector("#library-frame") !== null);
}

async function opened(dark = false): Promise<Page> {
  const page = await (await browser.newContext({ viewport: DESK, reducedMotion: "reduce" })).newPage();

  await served(page);

  if (dark) await page.evaluate(() => document.documentElement.classList.add("dark"));

  return page;
}

interface Split {
  width: number;
  height: number;
  drags: number;
  ends: number;
  nudges: number[];
}

async function split(page: Page): Promise<Split> {
  return await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { split: unknown }).split)) as Split);
}

// How a handle is drawn: its box, the line's colour and the grab room's box and fill, beside the
// border colour and the accent as the page resolves them.
async function look(page: Page, selector: string) {
  return await page.evaluate((chosen) => {
    const handle = document.querySelector(chosen)!;
    const box = handle.getBoundingClientRect();
    const line = getComputedStyle(handle, "::before");
    const room = getComputedStyle(handle, "::after");
    const probe = document.createElement("div");

    probe.style.backgroundColor = "var(--ui-border)";
    probe.style.color = "var(--ui-primary)";
    document.body.append(probe);

    const tokens = { border: getComputedStyle(probe).backgroundColor, accent: getComputedStyle(probe).color };

    probe.remove();

    return {
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      cursor: getComputedStyle(handle).cursor,
      outline: getComputedStyle(handle).outlineStyle,
      line: line.backgroundColor,
      roomLeft: Number.parseFloat(room.left),
      roomTop: Number.parseFloat(room.top),
      roomWidth: Number.parseFloat(room.width),
      roomHeight: Number.parseFloat(room.height),
      roomFill: room.backgroundColor,
      state: handle.getAttribute("data-state"),
      ...tokens
    };
  }, selector);
}

async function centre(page: Page, selector: string): Promise<{ x: number; y: number }> {
  const box = (await page.locator(selector).boundingBox())!;

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function transparent(colour: string): boolean {
  return colour === "rgba(0, 0, 0, 0)" || colour === "transparent";
}

describe.skipIf(!ready)("the shared splitter's look", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`draws one line with a wider grab room, lit only while dragged, in the ${theme} theme`, async () => {
      const page = await opened(theme === "dark");

      for (const selector of [OWN, LIBRARY]) {
        const rest = await look(page, selector);

        expect(rest.width).toBe(1);
        expect(rest.line).toBe(rest.border);
        expect([rest.roomLeft, rest.roomWidth]).toEqual([-3, 8]);
        expect(rest.cursor).toBe("col-resize");
        expect(transparent(rest.roomFill)).toBe(true);

        // A resting pointer changes nothing.
        const at = await centre(page, selector);

        await page.mouse.move(at.x, at.y);
        expect((await look(page, selector)).line).toBe(rest.border);

        await page.mouse.down();
        await page.mouse.move(at.x + 10, at.y);

        const dragged = await look(page, selector);

        expect(dragged.state).toBe("drag");
        expect(dragged.line).toBe(dragged.accent);
        await page.mouse.up();
        await page.mouse.move(at.x + 200, at.y + 400);
      }

      // The library's splitter draws its own cursor on the page while a pointer rests near its line.
      await page.mouse.move(DESK.width - 4, 4);

      const stacked = await look(page, STACKED);

      expect(stacked.height).toBe(1);
      expect([stacked.roomTop, stacked.roomHeight]).toEqual([-3, 8]);
      expect(stacked.cursor).toBe("row-resize");
      await page.close();
    });
  }

  test("fills the grab room for the keyboard's focus with no ring, and takes no focus from a mouse press", async () => {
    const page = await opened();

    await page.mouse.click(...Object.values(await centre(page, OWN)) as [number, number]);
    expect(await page.evaluate(() => document.activeElement?.getAttribute("role") ?? null)).toBeNull();

    await page.focus("#before");
    await page.keyboard.press("Tab");

    const focused = await look(page, OWN);

    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("List width");
    expect(focused.outline).toBe("none");
    expect(transparent(focused.roomFill)).toBe(false);
    expect(focused.line).toBe(focused.border);
    await page.close();
  });
});

describe.skipIf(!ready)("dragging the shared splitter", () => {
  test("follows the mouse over a frame and ends where the button is let go there", async () => {
    const page = await opened();
    const at = await centre(page, OWN);
    const start = (await split(page)).width;
    const frame = (await page.locator("#own-frame").boundingBox())!;

    await page.mouse.move(at.x, at.y);
    await page.mouse.down();

    // Every frame on the page stops taking the pointer while a handle is dragged, by the mark the handle sets
    // on the page's root.
    expect(await page.$$eval("iframe", (frames) => frames.map((one) => getComputedStyle(one).pointerEvents))).toEqual(["none", "none"]);
    expect(await page.evaluate(() => document.documentElement.getAttribute("data-split-drag"))).toBe("horizontal");

    for (let step = 1; step <= 10; step += 1) await page.mouse.move(at.x + step * 30, at.y);

    expect(at.x + 300).toBeGreaterThan(frame.x);
    expect((await split(page)).width).toBe(start + 300);
    await page.mouse.up();

    const ended = await split(page);

    expect([ended.drags, ended.ends]).toEqual([1, 1]);
    expect((await look(page, OWN)).state).toBe("inactive");
    expect(await page.$$eval("iframe", (frames) => frames.map((one) => getComputedStyle(one).pointerEvents))).toEqual(["auto", "auto"]);
    expect(await page.evaluate(() => document.documentElement.hasAttribute("data-split-drag"))).toBe(false);

    // With the button up, the pointer moves nothing.
    await page.mouse.move(at.x - 100, at.y);
    expect((await split(page)).width).toBe(start + 300);
    await page.close();
  });

  test("holds the bounds the host names", async () => {
    const page = await opened();
    const at = await centre(page, OWN);

    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 900, at.y, { steps: 6 });
    expect((await split(page)).width).toBe(600);
    await page.mouse.move(0, at.y, { steps: 6 });
    expect((await split(page)).width).toBe(120);
    await page.mouse.up();
    await page.close();
  });

  test("follows the mouse over a frame for the library's splitter in the shared style", async () => {
    const page = await opened();
    const at = await centre(page, LIBRARY);

    await page.mouse.move(at.x, at.y);
    await page.mouse.down();

    for (let step = 1; step <= 10; step += 1) await page.mouse.move(at.x + step * 30, at.y);

    const moved = (await page.locator("#library-left").boundingBox())!;

    expect(Math.abs(moved.x + moved.width - (at.x + 300))).toBeLessThan(2);
    await page.mouse.up();
    expect((await look(page, LIBRARY)).state).not.toBe("drag");
    await page.mouse.move(at.x, at.y);
    expect((await page.locator("#library-left").boundingBox())!.width).toBe(moved.width);
    await page.close();
  });

  test("steps along its travel with the arrow keys", async () => {
    const page = await opened();

    await page.focus("#before");
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowDown");

    const stepped = await split(page);

    expect(stepped.width).toBe(216);
    expect(stepped.nudges).toEqual([16, 16, -16]);

    await page.locator(STACKED).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    expect((await split(page)).height).toBe(96);
    await page.close();
  });

  test("follows a finger", async () => {
    const session = await openTouch({ reducedMotion: "reduce" });

    try {
      await served(session.page);

      const at = await centre(session.page, OWN);

      // A finger aims at a room twenty-four pixels across, centred on the line as the mouse's is.
      const room = await look(session.page, OWN);

      expect([room.roomLeft, room.roomWidth]).toEqual([-11, 24]);
      await session.swipe(at, { x: at.x + 120, y: at.y }, { steps: 12 });
      expect((await split(session.page)).width).toBeGreaterThan(300);
      expect((await look(session.page, OWN)).state).toBe("inactive");
    } finally {
      await session.close();
    }
  });
});

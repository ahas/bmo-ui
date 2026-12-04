import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright-core";

import { BROWSER_HOOK_MS, touchReady } from "./touch";

import type { Browser, Page } from "playwright-core";

// Where a field's words stand, how wide a value's list stands and how a running sentence breaks
// (`docs/components.md`, "Forms" and "Choosing a value"; `docs/design.md`, "Fonts"), read off a real
// Chromium at a desktop's width and at a phone's: fields side by side start their controls on one
// line with a description or without, a description stands 8 pixels under its control and gives its
// place to the field's error; the list is its control's width and shows the line under a label only
// on choices of one label, cut at its end; a sentence breaks between words, and a string with no
// space inside its box. Skipped where the browser build is not on the machine.

const ready = touchReady();
const ROOT = new URL("../../", import.meta.url).pathname;
const ORIGIN = "http://page.test";
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="/field-words-harness.js" defer></script></head><body><div id="page"></div></body></html>`;

const WIDTHS = [
  { name: "a desktop", width: 1280, height: 720 },
  { name: "a phone", width: 360, height: 780 }
];
// What a box's edge may stand off a whole pixel where the layout lands between two.
const SUBPIXEL = 1;
// How far a field's words stand under its control.
const UNDER = 8;
const FIELDS = ["bare", "described", "failed"] as const;

interface FieldSeen {
  control: { top: number; bottom: number };
  description: { top: number; shown: boolean } | null;
  error: { top: number } | null;
}

let out = "";
let script = "";
let browser: Browser;

beforeAll(async () => {
  if (!ready) return;

  out = mkdtempSync(join(tmpdir(), "bmo-ui-field-words-"));

  // The test runner names its own environment, which the build would read as a mode of its own; the
  // page is built as a host's script is, for production.
  const built = Bun.spawnSync(["bun", "x", "vite", "build", "--config", "tests/browser/field-words-harness.config.ts", "--outDir", out, "--logLevel", "error"], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: "production", VITE_CONFIG_NATIVE_IGNORE_WARNING: "true" }
  });

  if (built.exitCode !== 0) throw new Error(`the harness build failed: ${built.stderr.toString()}`);

  script = await Bun.file(join(out, "field-words-harness.js")).text();
  browser = await chromium.launch();
}, BROWSER_HOOK_MS);

afterAll(async () => {
  await browser?.close();

  if (out !== "") rmSync(out, { recursive: true, force: true });
});

async function pageAt(width: number, height: number): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();

  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;

    if (path === "/field-words-harness.js") return route.fulfill({ contentType: "text/javascript", body: script });
    if (path === "/") return route.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });

    return route.fulfill({ status: 404, body: "" });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector("#roles");

  return page;
}

async function fields(page: Page): Promise<Record<string, FieldSeen>> {
  return await page.evaluate((ids) => {
    const seen: Record<string, FieldSeen> = {};

    for (const id of ids) {
      const field = document.getElementById(id)!;
      const control = field.querySelector("input")!.getBoundingClientRect();
      const description = field.querySelector<HTMLElement>("[data-slot=description]");
      const error = field.querySelector<HTMLElement>("[data-slot=error]");

      seen[id] = {
        control: { top: control.top, bottom: control.bottom },
        description: description === null ? null : { top: description.getBoundingClientRect().top, shown: getComputedStyle(description).display !== "none" },
        error: error === null ? null : { top: error.getBoundingClientRect().top }
      };
    }

    return seen;
  }, FIELDS);
}

for (const { name, width, height } of WIDTHS) {
  describe.skipIf(!ready)(`a field's words and a value's list at ${name}'s width`, () => {
    let page: Page;

    beforeAll(async () => {
      page = await pageAt(width, height);
    }, BROWSER_HOOK_MS);

    test("start the controls of fields side by side on one line, with a description or without", async () => {
      const seen = await fields(page);

      for (const id of FIELDS) expect(Math.abs(seen[id]!.control.top - seen.bare!.control.top)).toBeLessThanOrEqual(SUBPIXEL);
    });

    test("stand a description under its control, and the field's error in its place", async () => {
      const seen = await fields(page);
      const described = seen.described!;
      const failed = seen.failed!;

      expect(described.description!.shown).toBe(true);
      expect(Math.abs(described.description!.top - described.control.bottom - UNDER)).toBeLessThanOrEqual(SUBPIXEL);
      expect(failed.description!.shown).toBe(false);
      expect(Math.abs(failed.error!.top - failed.control.bottom - UNDER)).toBeLessThanOrEqual(SUBPIXEL);
    });

    test("stand a value's list at its control's width, with the line under a label only on choices of one label", async () => {
      await page.click("#roles");
      await page.waitForSelector("[data-slot=content] [data-slot=item]");

      const list = await page.evaluate(async () => {
        const content = document.querySelector<HTMLElement>("[data-slot=content]")!;

        await Promise.all(content.getAnimations({ subtree: true }).map((animation) => animation.finished));

        const items = [...content.querySelectorAll<HTMLElement>("[data-slot=item]")].map((item) => {
          const line = item.querySelector<HTMLElement>("[data-slot=itemDescription]");
          const shown = line !== null && (line.textContent ?? "") !== "" && getComputedStyle(line).display !== "none";

          return { shown, cut: shown && line.scrollWidth > line.clientWidth };
        });

        return { width: content.getBoundingClientRect().width, control: document.getElementById("roles")!.getBoundingClientRect().width, items };
      });

      expect(Math.abs(list.width - list.control)).toBeLessThanOrEqual(SUBPIXEL);
      expect(list.items.map((item) => item.shown)).toEqual([false, true, true]);
      expect(list.items[2]!.cut).toBe(true);
      await page.keyboard.press("Escape");
    });

    test("break a sentence between words, and a string with no space inside its box", async () => {
      const seen = await page.evaluate(() => {
        const lines = (id: string): { lines: string[]; overflows: boolean } => {
          const box = document.getElementById(id)!;
          const text = box.firstChild!;
          const words = text.textContent!;
          const range = document.createRange();
          const rows = new Map<number, string>();

          for (let at = 0; at < words.length; at += 1) {
            range.setStart(text, at);
            range.setEnd(text, at + 1);

            const rect = range.getBoundingClientRect();

            if (rect.width === 0) continue;

            const top = Math.round(rect.top);

            rows.set(top, (rows.get(top) ?? "") + words[at]);
          }

          return { lines: [...rows.values()].map((line) => line.trim()).filter(Boolean), overflows: box.scrollWidth > box.clientWidth };
        };

        return { korean: lines("korean"), unbroken: lines("unbroken") };
      });

      // Every word of the Korean box is four syllables: a line holding a shorter piece cut a word.
      expect(seen.korean.lines.length).toBeGreaterThan(1);
      for (const line of seen.korean.lines) for (const word of line.split(" ")) expect(word.length).toBe(4);
      expect(seen.unbroken.lines.length).toBeGreaterThan(1);
      expect(seen.unbroken.overflows).toBe(false);
    });
  });
}

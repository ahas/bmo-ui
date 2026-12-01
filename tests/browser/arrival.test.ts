import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chromium } from "playwright-core";

import { BROWSER_HOOK_MS, touchReady } from "./touch";

import type { Browser, Page } from "playwright-core";
import type { Seen } from "./arrival-harness";

// How a moving list fills and how it stands while the page around it moves (`docs/design.md`, "Motion"), at a
// phone's width and a desk's: a list read in is a list that stands, so the first page read into an empty list and
// the next page put at its end stand where they land from their first frame, moving, unfolding and fading none;
// items unfold and fold only where the list's items change while it is read, a page read afresh in place of
// everything it held among them, as a filter does; and a change that moves the whole list down the page, a head
// above it growing in the same change, slides none of its items. Only the browser's own drawing can say it. Lengths
// are shortened on the page so a run costs a fraction of a second; skipped where the browser build is not on the
// machine.

const ready = touchReady();

const WIDTHS = [
  { name: "a phone's", width: 360, height: 740 },
  { name: "a desk's", width: 1280, height: 800 }
];

async function bundle(): Promise<string> {
  const built = await Bun.build({
    entrypoints: [new URL("./arrival-harness.ts", import.meta.url).pathname],
    target: "browser",
    define: {
      "process.env.NODE_ENV": '"production"',
      __VUE_OPTIONS_API__: "false",
      __VUE_PROD_DEVTOOLS__: "false",
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false"
    }
  });

  return (await built.outputs.find((output) => output.kind === "entry-point")?.text()) ?? "";
}

let browser: Browser;
let script: string;
let css: string;

beforeAll(async () => {
  if (!ready) return;

  [script, css] = await Promise.all([bundle(), Bun.file(new URL("../../app/assets/css/main.css", import.meta.url)).text()]);
  browser = await chromium.launch();
}, BROWSER_HOOK_MS);

afterAll(async () => {
  await browser?.close();
});

// Every frame an item was drawn in holds it at one place, one height and full opacity.
function stoodStill(frames: Seen[], keys: string[]): void {
  for (const key of keys) {
    const drawn = frames.filter((frame) => key in frame.boxes).map((frame) => frame.boxes[key]!);

    expect(drawn.length).toBeGreaterThan(0);
    expect(new Set(drawn.map((box) => `${box.top}:${box.height}`)).size).toBe(1);
    expect(drawn.every((box) => box.opacity === 1)).toBe(true);
  }
}

describe.skipIf(!ready).each(WIDTHS)("a moving list at $name width", ({ width, height }) => {
  let page: Page;

  beforeAll(async () => {
    page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(`<style>
      body { margin: 0; font: 16px sans-serif; }
      li[data-box] { box-sizing: border-box; padding: 8px; border: 1px solid #888; line-height: 22px; }
    </style><div id="box"></div>`);
    await page.addStyleTag({ content: css });
    await page.addStyleTag({ content: ":root { --bmo-motion-unfold: 160ms; }" });
    await page.addScriptTag({ type: "module", content: `${script}\n window.arrival = mountArrival(document.getElementById("box"));` });
    await page.waitForFunction(() => "arrival" in window);
  }, BROWSER_HOOK_MS);

  afterAll(async () => {
    await page?.close();
  });

  async function change(head: number, keys: string[]): Promise<Seen[]> {
    return page.evaluate(
      async ({ head, keys }) => {
        const arrival = (window as unknown as { arrival: import("./arrival-harness").ArrivalPage }).arrival;

        arrival.record();
        await new Promise((done) => requestAnimationFrame(() => done(null)));
        arrival.set(head, keys);

        return arrival.settled();
      },
      { head, keys }
    );
  }

  test("filled from empty stands every item where it lands from its first frame, fading and unfolding none", async () => {
    await change(40, []);

    stoodStill(await change(40, ["a", "b", "c", "d"]), ["a", "b", "c", "d"]);
  });

  test("lengthened by a page put at the end of items already standing stands at once, the ones before it still", async () => {
    await change(40, ["a", "b"]);

    stoodStill(await change(40, ["a", "b", "c", "d", "e"]), ["a", "b", "c", "d", "e"]);
  });

  test("read afresh in place of everything it held, as a filter does, unfolds its new items and folds the old", async () => {
    await change(40, ["a", "b"]);

    const frames = await change(40, ["p", "q", "r"]);
    const settled = frames.at(-1)!;

    // Each new item grows to its height through smaller ones, and each old one is drawn shorter before it goes.
    for (const key of ["p", "q", "r"]) {
      expect(frames.some((frame) => key in frame.boxes && frame.boxes[key]!.height < settled.boxes[key]!.height)).toBe(true);
    }

    expect(frames.some((frame) => "a" in frame.boxes && frame.boxes.a!.height < frames[0]!.boxes.a!.height)).toBe(true);
    expect(frames.every((frame) => Object.values(frame.boxes).every((box) => box.opacity === 1))).toBe(true);
  });

  test("moved down the page whole by a head growing above it slides none of its items", async () => {
    const before = await change(40, ["a", "b", "c", "d"]);
    const shifted = await change(140, ["a", "b", "c", "d", "e"]);
    const standing = before.at(-1)!;
    const settled = shifted.at(-1)!;

    // Each standing item is drawn at its new place in every frame: one hundred pixels further down, never on its way.
    for (const key of ["a", "b", "c", "d"]) {
      expect(settled.boxes[key]!.top).toBe(standing.boxes[key]!.top + 100);
      expect(new Set(shifted.filter((frame) => "e" in frame.boxes).map((frame) => frame.boxes[key]!.top))).toEqual(new Set([settled.boxes[key]!.top]));
    }
  });

  test("an item put between others unfolds and slides the ones after it to their places", async () => {
    await change(40, ["a", "b", "c"]);

    const frames = await change(40, ["a", "x", "b", "c"]);
    const settled = frames.at(-1)!;

    // The item put in grows to its height, and the items after it move down through places between where they stood
    // and where they stand.
    expect(frames.some((frame) => "x" in frame.boxes && frame.boxes.x!.height < settled.boxes.x!.height)).toBe(true);
    expect(frames.some((frame) => frame.boxes.c!.top < settled.boxes.c!.top)).toBe(true);
  });
});

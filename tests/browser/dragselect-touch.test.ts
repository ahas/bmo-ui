import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import { BROWSER_HOOK_MS, openTouch, touchReady } from "./touch";

// The choosing gesture under a real finger (`docs/components.md`, "A held finger"): a hold chooses the row
// and the drag from it takes the rows it passes, and a finger that only stops a gliding list holds nothing.
// Neither can be checked from a dispatched event, because what decides it is the browser's own reading of a
// press: how far a finger may wander and still be resting, and when a drag is a scroll it takes the stream
// away for.
//
// The page is the gesture alone rather than a screen, so nothing a screen does can stand in for the
// mechanism or hide it.
//
// Skipped where the browser build is not on the machine, as every touch check is.

const ready = touchReady();

async function bundle(): Promise<string> {
  const built = await Bun.build({
    entrypoints: [new URL("./dragselect-harness.ts", import.meta.url).pathname],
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

// The rows are tall enough that a finger aimed at one lands on it and nothing else, and the box
// holds seven of them with as many again below, so there is always somewhere left to scroll to.
const ROW_HEIGHT = 60;
const ROWS = 16;
const BOX_HEIGHT = 420;
// The rows a finger is aimed at, which are the ones standing clear of the bands the list scrolls
// itself in — a drag that ends inside one goes on choosing while the list carries it along.
const FROM = 1;
const TO = 3;

let script = "";
let touch: Awaited<ReturnType<typeof openTouch>>;

interface Row {
  key: string;
  mid: number;
}

async function mount(): Promise<void> {
  const { page } = touch;

  await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body { margin: 0; font: 16px sans-serif; }</style>
    <div id="box"></div>`);
  await page.addScriptTag({
    type: "module",
    content: `${script}
      window.list = mountDragList(document.getElementById("box"), { rows: ${ROWS}, rowHeight: ${ROW_HEIGHT}, height: ${BOX_HEIGHT} });`
  });
  await page.waitForFunction(() => "list" in window);
  await page.waitForSelector("[data-row]");
}

// The rows standing in the box now, with the height a finger aimed at each would land on.
async function rows(): Promise<Row[]> {
  return (await touch.page.evaluate((height) =>
    [...document.querySelectorAll("[data-row]")]
      .map((row) => {
        const box = row.getBoundingClientRect();

        return { key: row.getAttribute("data-row") ?? "", top: box.top, mid: box.top + box.height / 2, bottom: box.bottom };
      })
      .filter((row) => row.top >= 0 && row.bottom <= height), BOX_HEIGHT
  )) as Row[];
}

async function chosen(): Promise<string[]> {
  return (await touch.page.evaluate(() => (window as unknown as { list: { chosen: () => string[] } }).list.chosen())) as string[];
}

describe.skipIf(!ready)("choosing rows with a held finger", () => {
  beforeAll(async () => {
    script = await bundle();
    touch = await openTouch({ reducedMotion: "reduce" });
  }, BROWSER_HOOK_MS);

  afterAll(async () => {
    await touch?.close();
  }, BROWSER_HOOK_MS);

  test("a hold chooses the row under the finger, and the drag from it takes every row it passes", async () => {
    await mount();

    const standing = await rows();

    await touch.swipe({ x: 180, y: (standing[FROM] as Row).mid }, { x: 180, y: (standing[TO] as Row).mid }, { holdMs: 800, steps: 6, pauseMs: 40 });

    expect((await chosen()).sort()).toEqual(["r2", "r3", "r4"]);
  }, 60_000);

  test("a finger that stops a gliding list holds nothing, and pressed again on the list standing it holds", async () => {
    await mount();

    // The list set gliding the way a flick leaves it: moving a little every frame on its own until a
    // finger lands, which is what stops it. A real flick is the browser's to carry on or not, so the
    // glide is the page's own and stops exactly where a finger stops one.
    await touch.page.evaluate(() => {
      const box = document.querySelector("[data-row]")?.parentElement;
      let gliding = true;

      window.addEventListener("touchstart", () => (gliding = false), { capture: true, once: true });

      const step = (): void => {
        if (!gliding || box === null || box === undefined) return;
        box.scrollTop += 3;
        requestAnimationFrame(step);
      };

      requestAnimationFrame(step);
    });
    await touch.page.waitForTimeout(150);

    const gliding = await rows();

    await touch.press({ x: 180, y: (gliding[FROM] as Row).mid }, { holdMs: 800 });
    expect(await chosen()).toEqual([]);

    const standing = await rows();
    const row = standing[FROM] as Row;

    await touch.press({ x: 180, y: row.mid }, { holdMs: 800 });
    expect(await chosen()).toEqual([row.key]);
  }, 60_000);
});

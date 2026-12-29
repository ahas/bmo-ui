import { describe, expect, test } from "bun:test";

import { ORIGIN, useHarness } from "./harness";
import { touchReady } from "./touch";

import type { Page } from "playwright-core";

// Folders folding in a real browser (`docs/design.md`, "Motion"), judged by the frames it painted: while a
// folder folds or unfolds, and whatever is pressed before it ends, no row is drawn where a head stands. Read off
// the pixels, since the styles the page computes stay in step where what is painted does not. The browser moves a
// clip on a thread of its own, as some installs do. Skipped where the browser build is not on the machine.

const ready = touchReady();
const site = useHarness("moving-list", undefined, ["--enable-blink-features=CompositeClipPathAnimation"]);

// The places of each folder's head with every folder open.
const HEADS = { a: 0, b: 424, c: 560 };

// How far under its head's top a head's strip starts.
const STRIP = 4;

type Press = [folder: string, shut: boolean, after?: { head: string; moved: number }];

interface Frame {
  // How many heights show both a head and a row.
  overlap: number;
  // The heights at which a head begins.
  heads: number[];
}

async function opened(reducedMotion: "reduce" | "no-preference"): Promise<Page> {
  const page = await (await site.browser.newContext({ viewport: { width: 320, height: 1100 }, reducedMotion })).newPage();

  await site.serve(page);
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector("[data-row]");

  return page;
}

// Waits until the page holds still and has painted.
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => document.getAnimations().length === 0);
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
}

// Presses folders one after another, each once the head named before it has moved that far from where it stood.
async function press(page: Page, presses: Press[]): Promise<void> {
  await page.evaluate(async (presses) => {
    const fold = (window as unknown as { fold: (folder: string, shut: boolean) => void }).fold;
    const top = (head: string) => document.querySelector(`[data-head=${head}]`)!.getBoundingClientRect().top;

    for (const [folder, shut, after] of presses) {
      if (after !== undefined) {
        const from = top(after.head);

        await new Promise<void>((done) => {
          const look = () => (Math.abs(top(after.head) - from) >= after.moved ? done() : requestAnimationFrame(look));

          look();
        });
      }

      fold(folder, shut);
    }
  }, presses);
}

// Every frame the browser painted while the folders were pressed.
async function painted(page: Page, presses: Press[]): Promise<Frame[]> {
  const session = await page.context().newCDPSession(page);
  const shots: string[] = [];

  session.on("Page.screencastFrame", ({ data, sessionId }) => {
    shots.push(data);
    void session.send("Page.screencastFrameAck", { sessionId });
  });
  await session.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await press(page, presses);
  await settled(page);
  await session.send("Page.stopScreencast");
  await session.detach();

  return await page.evaluate(async ({ shots, strip }) => {
    const frames: Frame[] = [];

    for (const shot of shots) {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d")!;

      canvas.drawImage(image, 0, 0);

      const column = (x: number) => canvas.getImageData(x, 0, 1, image.height).data;
      const heads = column(10);
      const rows = column(50);
      const green = (y: number) => y >= 0 && heads[y * 4 + 1]! > 120 && heads[y * 4]! < 60;
      const red = (y: number) => rows[y * 4]! > 150 && rows[y * 4 + 1]! < 60;
      const heights = Array.from({ length: image.height }, (_, y) => y);

      frames.push({ overlap: heights.filter((y) => green(y) && red(y)).length, heads: heights.filter((y) => green(y) && !green(y - 1)).map((y) => y - strip) });
    }

    return frames;
  }, { shots, strip: STRIP });
}

function worst(frames: Frame[]): number {
  return Math.max(0, ...frames.map((frame) => frame.overlap));
}

// How many places the head under the first folder was painted at between its two ends.
function between(frames: Frame[]): number {
  return new Set(frames.map((frame) => frame.heads[1]).filter((top) => top !== undefined && top > 41 && top < HEADS.b - 1)).size;
}

describe.skipIf(!ready)("folders folding", () => {
  const moves: { name: string; shut?: string[]; presses: Press[]; head: string; ends: number }[] = [
    { name: "a long folder folds", presses: [["a", true]], head: "b", ends: 40 },
    { name: "a short folder folds", presses: [["b", true]], head: "c", ends: 464 },
    { name: "a long folder unfolds", shut: ["a"], presses: [["a", false]], head: "b", ends: HEADS.b },
    { name: "a short folder unfolds", shut: ["b"], presses: [["b", false]], head: "c", ends: HEADS.c },
    {
      name: "a folder is opened while it folds and folded again",
      presses: [["a", true], ["a", false, { head: "b", moved: 100 }], ["a", true, { head: "b", moved: 40 }]],
      head: "b",
      ends: 40
    },
    { name: "two folders fold one after the other", presses: [["a", true], ["b", true, { head: "b", moved: 60 }]], head: "c", ends: 80 }
  ];

  for (const { name, shut = [], presses, head, ends } of moves) {
    test(`${name} with no row drawn over a head`, async () => {
      const page = await opened("no-preference");

      await press(page, shut.map((folder) => [folder, true]));
      await settled(page);

      const frames = await painted(page, presses);

      expect(frames.length).toBeGreaterThan(3);
      expect(worst(frames)).toBeLessThanOrEqual(1);
      expect(await page.$eval(`[data-head=${head}]`, (element) => element.getBoundingClientRect().top)).toBe(ends);
      await page.context().close();
    });
  }

  test("the frames in the middle of a fold are the ones judged", async () => {
    const page = await opened("no-preference");

    expect(between(await painted(page, [["a", true]]))).toBeGreaterThan(2);
    await page.context().close();
  });

  test("a reader who asked for less movement sees a folder shut at once", async () => {
    const page = await opened("reduce");
    const frames = await painted(page, [["a", true]]);

    expect(between(frames)).toBe(0);
    expect(worst(frames)).toBeLessThanOrEqual(1);
    await page.context().close();
  });
});

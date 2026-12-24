import { describe, expect, test } from "bun:test";

import { ORIGIN, useHarness } from "./harness";
import { centreOf, openTouch, touchReady } from "./touch";

import type { Page } from "playwright-core";

// The sortable list drawn by a real browser (`docs/components.md`, "Sortable lists"), worked as a hand works it.
// A mouse carrying an item by its handle lifts it where it stands to follow the pointer while its own place stays
// an empty gap, and the items it passes slide by the item's height to make room; let go over the list, it settles,
// the move is answered and the order changes with nothing sliding a second time, while Escape or a drop outside the
// list leaves it as it was. A press that never travels moves nothing. The keyboard picks up, moves a place at a time
// and sets down, the handle keeping the focus. At a phone's width a finger's long press on the handle carries the
// item, and a finger swiping over the list without holding scrolls it and moves nothing. Held at an edge of the box,
// the list scrolls no further than its own end, the box's scroll length stays, and a drop there takes that end's
// place. Skipped where the browser build is not on the machine.

const ready = touchReady();
const HANDLE = "[data-sortable-handle]";
const ITEM = "[data-sortable-item]";
const CARRIED = "[data-sortable-carried]";
const DESK = { width: 1280, height: 800 };

const site = useHarness("sortable-list");

async function served(page: Page, query = ""): Promise<void> {
  await site.serve(page);
  await page.goto(`${ORIGIN}/${query}`);
  await page.waitForSelector(HANDLE);
  await page.waitForFunction(() => "sortable" in window);
}

async function opened(query = ""): Promise<Page> {
  const page = await (await site.browser.newContext({ viewport: DESK })).newPage();

  await served(page, query);

  return page;
}

// The order the page holds, as it writes it under the box.
async function order(page: Page): Promise<string[]> {
  return ((await page.textContent("#order")) ?? "").split(" ");
}

// The centre of the handle of the item at `index`, and the height of one item.
async function handleAt(page: Page, index: number): Promise<{ x: number; y: number; height: number }> {
  return await page.$$eval(
    HANDLE,
    (handles, at) => {
      const box = handles[at as number]!.getBoundingClientRect();
      const item = handles[at as number]!.closest("[data-sortable-item]")!.getBoundingClientRect();

      return { x: box.left + box.width / 2, y: box.top + box.height / 2, height: item.height };
    },
    index
  );
}

// The vertical shift the item at `index` stands at now.
async function shiftOf(page: Page, index: number): Promise<number> {
  return await page.$$eval(
    ITEM,
    (items, at) => {
      const [, y] = getComputedStyle(items[at as number]!).translate.split(" ");

      return Math.round(Number.parseFloat(y ?? "0"));
    },
    index
  );
}

// The box that scrolls the list, and how far the list's two ends stand past the box's.
async function scrolling(page: Page): Promise<{ height: number; at: number; above: number; below: number; y: { top: number; bottom: number } }> {
  return await page.$eval("[data-scroller]", (scroller) => {
    const box = scroller.getBoundingClientRect();
    return {
      height: scroller.scrollHeight,
      at: scroller.scrollTop,
      above: box.top - scroller.querySelector("[data-sortable-list]")!.getBoundingClientRect().top,
      below: scroller.querySelector("[data-sortable-list]")!.getBoundingClientRect().bottom - box.bottom,
      y: { top: box.top, bottom: box.bottom }
    };
  });
}

// Lets the edge scroll run on for some frames, long enough for a scroll that has not stopped to show.
async function framesPass(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (let frame = 0; frame < 30; frame += 1) await new Promise(requestAnimationFrame);
  });
}

// Takes the item at `index` by its handle and holds it just inside an edge of the box.
async function heldAt(page: Page, index: number, edge: "top" | "bottom"): Promise<void> {
  const start = await handleAt(page, index);
  const { y } = await scrolling(page);

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, edge === "top" ? y.top + 4 : y.bottom - 4, { steps: 10 });
}

async function dropped(page: Page): Promise<void> {
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector("[data-sortable-carried]") === null);
}

describe("the sortable list, worked by hand", () => {
  test.skipIf(!ready)("held at the box's bottom, the scroll stops at the list's end and the drop takes the last place", async () => {
    const page = await opened();
    const before = await scrolling(page);

    await heldAt(page, 0, "bottom");
    await page.waitForFunction(() => {
      const box = document.querySelector("[data-scroller]")!;

      return box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
    });

    const stopped = await scrolling(page);

    await framesPass(page);
    expect(await scrolling(page)).toEqual(stopped);
    expect(stopped.height).toBe(before.height);

    await dropped(page);
    expect((await order(page)).at(-1)).toBe("Alder");
    expect(await page.evaluate(() => (window as unknown as { sortable: { moves: { value: unknown } } }).sortable.moves.value)).toEqual([[0, 11]]);
    await page.context().close();
  });

  test.skipIf(!ready)("with content around the list, either edge stops at the list's own end and keeps the drop", async () => {
    const page = await opened("?around");

    await page.$eval("[data-sortable-list]", (list) => list.scrollIntoView({ block: "start" }));

    const before = await scrolling(page);

    await heldAt(page, 0, "bottom");
    await page.waitForFunction(() => {
      const box = document.querySelector("[data-scroller]")!.getBoundingClientRect();

      return document.querySelector("[data-sortable-list]")!.getBoundingClientRect().bottom - box.bottom < 1;
    });
    await framesPass(page);

    const low = await scrolling(page);

    expect(Math.abs(low.below)).toBeLessThan(2);
    expect(low.height).toBe(before.height);
    await dropped(page);
    expect((await order(page)).at(-1)).toBe("Alder");

    await heldAt(page, 11, "top");
    await page.waitForFunction(() => {
      const box = document.querySelector("[data-scroller]")!.getBoundingClientRect();

      return box.top - document.querySelector("[data-sortable-list]")!.getBoundingClientRect().top < 1;
    });
    await framesPass(page);

    const high = await scrolling(page);

    expect(Math.abs(high.above)).toBeLessThan(2);
    expect(high.height).toBe(before.height);
    await dropped(page);
    expect((await order(page))[0]).toBe("Alder");
    await page.context().close();
  });


  test.skipIf(!ready)("a mouse lifts the item, the others slide to make room, and the drop answers the move", async () => {
    const page = await opened();
    const start = await handleAt(page, 0);

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    // Past two items' middles, in steps, the way a hand drags.
    await page.mouse.move(start.x, start.y + start.height * 2.2, { steps: 12 });

    // The carried item follows the pointer where it stands, and the two items it passed slide up by its height
    // while the one after them stays.
    const height = Math.round(start.height);

    await page.waitForFunction((h) => {
      const shifts = [...document.querySelectorAll("[data-sortable-item]")].map((item) => getComputedStyle(item).translate);

      return shifts[1] === `0px -${h}px` && shifts[2] === `0px -${h}px` && document.getAnimations().filter((one) => "transitionProperty" in one && /translate|transform/.test(String(one.transitionProperty))).length === 0;
    }, height);
    expect(await page.locator(CARRIED).count()).toBe(1);
    expect(Math.abs((await shiftOf(page, 0)) - start.height * 2.2)).toBeLessThan(2);
    expect(await shiftOf(page, 3)).toBe(0);

    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector("[data-sortable-carried]") === null);
    // The new order stands where the carry left every item: nothing slides once more.
    expect(await page.evaluate(() => document.getAnimations().filter((one) => "transitionProperty" in one && /translate|transform/.test(String(one.transitionProperty))).length)).toBe(0);

    expect((await order(page)).slice(0, 4)).toEqual(["Birch", "Cedar", "Alder", "Dogwood"]);
    expect(await page.evaluate(() => (window as unknown as { sortable: { moves: { value: unknown } } }).sortable.moves.value)).toEqual([[0, 2]]);
    await page.context().close();
  });

  test.skipIf(!ready)("Escape and a drop outside the list put the item back and change nothing", async () => {
    const page = await opened();
    const start = await handleAt(page, 1);
    const before = await order(page);

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x, start.y + start.height * 2, { steps: 10 });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector("[data-sortable-carried]") === null);
    expect(await order(page)).toEqual(before);

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 900, start.y + 40, { steps: 10 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector("[data-sortable-carried]") === null);
    expect(await order(page)).toEqual(before);

    // A press let go where it went down carries nothing, and the handle shows it is held down until it lets go.
    const ground = async (): Promise<string> => await page.$$eval(HANDLE, (handles) => getComputedStyle(handles[1]!).backgroundColor);

    await page.mouse.move(0, 0);
    const resting = await ground();

    await page.mouse.move(start.x, start.y);
    const hovered = await ground();

    await page.mouse.down();
    const pressed = await ground();

    expect(hovered).not.toBe(resting);
    expect(pressed).not.toBe(resting);
    await page.mouse.up();
    expect(await page.locator(CARRIED).count()).toBe(0);
    expect(await order(page)).toEqual(before);
    await page.context().close();
  });

  test.skipIf(!ready)("the keyboard picks an item up, moves it a place at a time and sets it down", async () => {
    const page = await opened();

    await page.focus(HANDLE);
    await page.keyboard.press("Space");
    expect(await page.getAttribute(HANDLE, "aria-pressed")).toBe("true");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    expect(await page.textContent("[role=status]")).toContain("Alder, place 3 of 12");
    await page.keyboard.press("Space");
    expect((await order(page)).slice(0, 3)).toEqual(["Birch", "Cedar", "Alder"]);
    // The handle that carried it keeps the focus where it landed, so the keys go on answering from there.
    await page.waitForFunction(() => document.activeElement?.closest("[data-sortable-item]")?.textContent?.includes("Alder") === true);

    // Escape puts a carried item back.
    await page.focus(HANDLE);
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("[data-sortable-carried]") === null);
    expect((await order(page)).slice(0, 3)).toEqual(["Birch", "Cedar", "Alder"]);
    await page.context().close();
  });

  test.skipIf(!ready)("at a phone's width a finger's long press carries the item, and a plain swipe only scrolls", async () => {
    const session = await openTouch();

    try {
      await served(session.page);

      const at = await centreOf(session.page, HANDLE);
      const height = (await handleAt(session.page, 0)).height;

      await session.swipe(at, { x: at.x, y: at.y + height * 2.2 }, { holdMs: 650, steps: 14, restMs: 250 });
      await session.page.waitForFunction(() => document.querySelector("[data-sortable-carried]") === null);
      expect((await order(session.page)).slice(0, 3)).toEqual(["Birch", "Cedar", "Alder"]);

      // A swipe that sets off at once is the finger scrolling, and moves nothing.
      const before = await order(session.page);

      await session.swipe(at, { x: at.x, y: at.y + height * 2.2 }, { steps: 14 });
      expect(await session.page.locator(CARRIED).count()).toBe(0);
      expect(await order(session.page)).toEqual(before);
    } finally {
      await session.close();
    }
  });
});

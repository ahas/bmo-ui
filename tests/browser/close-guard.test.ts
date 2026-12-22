import { describe, expect, test } from "bun:test";

import { ORIGIN, useHarness } from "./harness";
import { touchReady } from "./touch";

import type { BrowserContext, Page } from "playwright-core";

// A form's dialog asks before it closes only while its values differ from what it opened with
// (`docs/components.md`, "Forms" and "Floating things"): left untouched as its data lands, or with its
// change saved, it closes at once. Its close over one holding a change asks first with the dialog
// still standing under the question, and so does the back gesture: discard takes both away and leaves
// the history as it was, and every way out of the question keeps the dialog standing with an entry of
// its own. A focus handed back to the page while a picker stands open in the dialog raises no question,
// and Esc asks with the focus in a date field's segment. A finger's tap away and back each ask once
// where the question is answered the moment it opens. The page is built as the layer's custom elements
// are, from the components that ship, and driven by a real Chromium at a desktop's width, and a
// phone's for a finger. Skipped where the browser build is not on the machine.

const ready = touchReady();
const OPEN = "[data-open]";
const REASON = "[data-reason]";
const SAVE = "[data-save]";
const LANDED = "Annual leave";
const FORM = "[role=dialog]:has([data-reason])";
const DISCARD_TITLE = "Discard unsaved changes?";
const QUESTION = `[role=dialog]:has-text('${DISCARD_TITLE}')`;

const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 360, height: 740 };

const site = useHarness("close-guard");

// The page with the form's dialog standing open, its data landed after it opened; a phone's touch
// screen where `touch` says so.
async function opened(touch = false): Promise<{ context: BrowserContext; page: Page }> {
  const context = await site.browser.newContext({ viewport: touch ? PHONE : DESKTOP, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();

  await site.serve(page);
  await page.goto(`${ORIGIN}/`);
  await page.click(OPEN);
  await settledOn(page, 1);
  await page.evaluate((reason) => (window as unknown as { land: (reason: string) => void }).land(reason), LANDED);
  await page.waitForFunction((reason) => document.querySelector<HTMLTextAreaElement>("[data-reason]")?.value === reason, LANDED, { timeout: 3000 });

  return { context, page };
}

// The page with the form's dialog standing open and a change written into it.
async function changed(touch = false): Promise<{ context: BrowserContext; page: Page }> {
  const { context, page } = await opened(touch);

  await page.fill(REASON, "Family event");

  return { context, page };
}

// The focus handed back from outside while the dialog stands, as a menu that opened it hands the
// focus to its trigger once its own way out has played: it lands while the reader has a picker open
// in the dialog, whose hold on the focus stands above the dialog's, so the move reaches the dialog as
// an outside focus it refuses. The page's own button takes it, and the picker going with it is
// awaited before the answer to that hand-back is read.
async function handFocusBack(page: Page): Promise<void> {
  await page.click("[data-pick]");
  await page.waitForSelector("[data-half]", { timeout: 3000 });
  await page.evaluate(() => document.querySelector<HTMLButtonElement>("[data-open]")?.focus());
  await page.waitForSelector("[data-half]", { state: "detached", timeout: 3000 });
  await page.evaluate(() => new Promise((frame) => requestAnimationFrame(() => requestAnimationFrame(frame))));
}

// The dialog goes at once on the way out taken, with no question raised, and its entry with it.
async function closesAtOnce(page: Page, leave: () => Promise<void>): Promise<void> {
  await leave();
  await page.waitForSelector(FORM, { state: "detached", timeout: 3000 });

  expect(await page.locator(QUESTION).count()).toBe(0);

  await settledOn(page, 0);
}

const pressClose = (page: Page) => () => page.getByRole("button", { name: "Close" }).click();
const pressEsc = (page: Page) => () => page.keyboard.press("Escape");

// Whether the page stands on an entry pushed for a floating thing, and how many layers are registered.
async function entries(page: Page): Promise<{ layers: number; marked: boolean }> {
  return page.evaluate(() => ({
    layers: (window as unknown as { layerCount: () => number }).layerCount(),
    marked: (history.state as Record<string, unknown> | null)?.bmoLayer !== undefined
  }));
}

// Resolves once as many layers are registered as are named and the page stands on the top one's entry.
async function settledOn(page: Page, layers: number): Promise<void> {
  await page.waitForFunction(
    (count) =>
      (window as unknown as { layerCount: () => number }).layerCount() === count &&
      ((history.state as Record<string, unknown> | null)?.bmoLayer !== undefined) === (count > 0),
    layers,
    { timeout: 3000 }
  );
}

// One press of back, answered by the question standing over the form's dialog: the question first
// raised is the one still standing once its entry has been pushed, not one closed unanswered.
async function backAsks(page: Page): Promise<void> {
  await page.evaluate(() => history.back());

  const question = await page.waitForSelector(QUESTION, { timeout: 3000 });

  await settledOn(page, 1);

  expect(await question.evaluate((element) => element.isConnected && element.getAttribute("data-state"))).toBe("open");
  expect(await page.locator(FORM).count()).toBe(1);
}

// The first segment of the component library's own date field, which keeps every key but Tab for itself.
const DATE_SEGMENT = "[data-reka-date-field-segment=month]";

// One press of Esc answered by the question standing over the form's dialog.
async function escAsks(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.waitForSelector(QUESTION, { timeout: 3000 });

  expect(await page.locator(FORM).count()).toBe(1);
}

describe.skipIf(!ready)("a form's dialog with no change", () => {
  test("closes at once when left untouched, its data landing after it opened", async () => {
    const { context, page } = await opened();

    await closesAtOnce(page, pressEsc(page));

    await context.close();
  });

  test("closes at once once its change is saved", async () => {
    const { context, page } = await changed();

    await page.click(SAVE);
    await closesAtOnce(page, pressEsc(page));

    await context.close();
  });
});

describe.skipIf(!ready)("the close of a form's dialog holding a change", () => {
  test("asks first with the dialog standing under the question, and discard takes both away", async () => {
    const { context, page } = await changed();

    await pressClose(page)();
    await page.waitForSelector(QUESTION, { timeout: 3000 });

    expect(await page.locator(FORM).count()).toBe(1);

    await page.getByRole("button", { name: "Discard" }).click();
    await page.waitForSelector("[role=dialog]", { state: "detached", timeout: 3000 });
    await settledOn(page, 0);

    await context.close();
  });

  test("is held by cancel on the question, the dialog keeping its change", async () => {
    const { context, page } = await changed();

    await pressClose(page)();
    await page.waitForSelector(QUESTION, { timeout: 3000 });
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForSelector(QUESTION, { state: "detached", timeout: 3000 });
    await settledOn(page, 1);

    expect(await page.locator(FORM).count()).toBe(1);
    expect(await page.inputValue(REASON)).toBe("Family event");

    await context.close();
  });
});

describe.skipIf(!ready)("a focus handed back to the page over a form's dialog", () => {
  test("raises no question once the form has turned dirty, and Esc still asks and Cancel holds", async () => {
    const { context, page } = await changed();

    await handFocusBack(page);

    expect(await page.locator(QUESTION).count()).toBe(0);
    expect(await page.locator(FORM).count()).toBe(1);

    await escAsks(page);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForSelector(QUESTION, { state: "detached", timeout: 3000 });
    await settledOn(page, 1);

    expect(await page.inputValue(REASON)).toBe("Family event");

    await context.close();
  });
});

describe.skipIf(!ready)("the back gesture over a form's dialog holding a change", () => {
  test("asks first, and discard takes the dialog away and leaves the history as it was", async () => {
    const { context, page } = await changed();

    await backAsks(page);
    await page.getByRole("button", { name: "Discard" }).click();
    await page.waitForSelector("[role=dialog]", { state: "detached", timeout: 3000 });
    await settledOn(page, 0);

    expect(await entries(page)).toEqual({ layers: 0, marked: false });

    await context.close();
  });

  test("is held by back on the question, the dialog keeping its change and an entry of its own", async () => {
    const { context, page } = await changed();

    await backAsks(page);
    await page.evaluate(() => history.back());
    await page.waitForSelector(QUESTION, { state: "detached", timeout: 3000 });
    await settledOn(page, 1);

    expect(await page.inputValue(REASON)).toBe("Family event");

    // The dialog's own entry stands again, so the next press asks again rather than leaving the page.
    await backAsks(page);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForSelector(QUESTION, { state: "detached", timeout: 3000 });
    await settledOn(page, 1);

    expect(await page.locator(FORM).count()).toBe(1);

    await context.close();
  });
});

describe.skipIf(!ready)("a form's dialog with the focus in a date field's segment", () => {
  test("asks on Esc while it holds a change", async () => {
    const { context, page } = await changed();

    await page.click(DATE_SEGMENT);
    await escAsks(page);

    await context.close();
  });
});

// The reader answering the question the moment it opens, before the overlays module next looks at the
// page (`docs/components.md`, "Floating things" and "A finger's tap away from what floats only closes
// it"): Esc puts the question away, the form's dialog stands on with its change as the one layer, on
// an entry of its own, and the press that raised the question asks nothing more. Each question that opens is counted
// from the page, and the first is answered there in the turn it opened, so how soon the answer lands
// does not hang on the test's own round trip. It is asked at a phone's width, where a tap is a
// finger's.
const ANSWERED_AT_ONCE = [
  { way: "a tap away", leave: (page: Page) => page.touchscreen.tap(4, 4) },
  { way: "back", leave: (page: Page) => page.evaluate(() => history.back()) }
];

// Counts every question that opens from here on, and answers the first with Esc as it opens.
async function answerAtOnce(page: Page): Promise<void> {
  await page.evaluate((title) => {
    const watched = window as unknown as { questions: number };
    const seen = new WeakSet<Element>();

    watched.questions = 0;
    new MutationObserver(() => {
      for (const layer of Array.from(document.querySelectorAll("[data-dismissable-layer][role=dialog]"))) {
        if (seen.has(layer) || layer.getAttribute("data-state") !== "open" || layer.textContent?.includes(title) !== true) continue;

        seen.add(layer);
        watched.questions += 1;

        if (watched.questions === 1) {
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
        }
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
  }, DISCARD_TITLE);
}

// How many questions have opened and how many dialogs stand once the question answered has gone from
// the page. Whatever the press still does after an answer it waits on that question's leaving for, and
// does on the first frame after it has gone, so the count is read two frames later.
async function afterTheAnswer(page: Page): Promise<{ questions: number; dialogs: number }> {
  await page.waitForFunction(() => (window as unknown as { questions: number }).questions > 0, null, { timeout: 3000 });
  await page.waitForSelector(QUESTION, { state: "detached", timeout: 3000 });

  return page.evaluate(
    () =>
      new Promise<{ questions: number; dialogs: number }>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            resolve({
              questions: (window as unknown as { questions: number }).questions,
              dialogs: document.querySelectorAll("[role=dialog]").length
            })
          )
        )
      )
  );
}

describe.skipIf(!ready)("a form's dialog holding a change, its question answered at once, on a phone", () => {
  for (const { way, leave } of ANSWERED_AT_ONCE) {
    test(`asks once on ${way}, stands on as the one layer with its change, and asks again on the next`, async () => {
      const { context, page } = await changed(true);

      await answerAtOnce(page);
      await leave(page);

      expect(await afterTheAnswer(page)).toEqual({ questions: 1, dialogs: 1 });

      await settledOn(page, 1);

      expect(await page.inputValue(REASON)).toBe("Family event");

      // The dialog stands as a layer again, so the next press the same way asks again, and discard
      // leaves the history as it was.
      await leave(page);
      await page.waitForSelector(QUESTION, { timeout: 3000 });

      expect(await page.locator(FORM).count()).toBe(1);

      await page.getByRole("button", { name: "Discard" }).click();
      await page.waitForSelector("[role=dialog]", { state: "detached", timeout: 3000 });
      await settledOn(page, 0);

      expect(await entries(page)).toEqual({ layers: 0, marked: false });

      await context.close();
    });
  }
});

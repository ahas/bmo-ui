import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import { ORIGIN, useHarness } from "./harness";
import { pressSystemBack, standInSystemBack } from "./system-back";
import { BROWSER_HOOK_MS, centreOf, openTouch, touchReady } from "./touch";

import type { TouchSession } from "./touch";

import type { Page } from "playwright-core";

// The one select drawn by a real browser (`docs/components.md`, "Choosing a value"): typing narrows a list
// to what the choices show with the hits marked and the headings of what stays, a list found over a road
// asks it and says when nothing came back or it refused, a list of several values names every value chosen
// and ends a value at its separators however the keyboard writes them, once an input method commits a word,
// at Enter where nothing stands highlighted, at a paste cut there and as it closes, and a choice of nothing
// keyed by the empty string is listed, taken and named. Under a finger at a phone's width the back gesture
// closes the list alone, and a tap away closes it while the dialog or drawer around it stands. Which choices
// the words keep is the choices module's own test (`tests/domain/choices.test.ts`). Skipped where the
// browser build is not on the machine.

const ready = touchReady();
const LIST = "[data-slot=content]";
const FIELD = `${LIST} input`;

const site = useHarness("choice");

async function serve(page: Page): Promise<void> {
  await site.serve(page);
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector("#found");
}

// What the open list shows, top to bottom: each heading as `# words`, each choice by its label.
async function listedAs(page: Page, wanted: string[]): Promise<void> {
  await page.waitForFunction(
    ([selector, words]) =>
      JSON.stringify(
        [...document.querySelectorAll(selector)].map((part) => (part.getAttribute("data-slot") === "label" ? `# ${part.textContent?.trim()}` : (part.textContent?.trim() ?? "")))
      ) === JSON.stringify(words),
    [`${LIST} [data-slot=label], ${LIST} [data-slot=itemLabel]`, wanted] as const,
    { timeout: 3_000 }
  );
}

// The cities' list whole: its two headings and its twelve choices.
async function listedWhole(page: Page): Promise<void> {
  await listedAs(page, ["# North", "Berlin", "Dublin", "Oslo", "Riga", "Tallinn", "Vienna", "# South", "Athens", "Lisbon", "Madrid", "Rome", "Seville", "Valletta"]);
}

// The values the separators' list took last, as its screen writes them beside it, its search cleared.
async function takenAs(page: Page, values: string[]): Promise<void> {
  await page.waitForFunction(
    ([field, wanted]) => {
      const held = JSON.parse(document.querySelector("#cut-value")?.textContent ?? "[]") as string[];

      return JSON.stringify(held.slice(-wanted.length)) === JSON.stringify(wanted) && (document.querySelector(field) as HTMLInputElement | null)?.value === "";
    },
    [FIELD, values] as const,
    { timeout: 3_000 }
  );
}

// Pastes words into the open list's search, saying whether the select took the paste as values
// rather than leaving it to be typed.
async function pasted(page: Page, words: string): Promise<boolean> {
  return await page.$eval(
    FIELD,
    (input, text) => {
      const data = new DataTransfer();

      data.setData("text/plain", text);

      return !input.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    },
    words
  );
}

async function saysEmpty(page: Page, words: string): Promise<void> {
  await page.waitForFunction(([selector, wanted]) => document.querySelector(selector)?.textContent?.trim() === wanted, [`${LIST} [data-slot=empty]`, words] as const, {
    timeout: 3_000
  });
}

async function close(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.waitForSelector(LIST, { state: "detached" });
}

// Closes a list a failed test left open, so the next test starts from a closed select and fails only
// where its own check does.
async function closeLeftOpen(page: Page): Promise<void> {
  if ((await page.$(LIST)) !== null) await close(page);
}

describe.skipIf(!ready)("the one select at a desktop's width", () => {
  let page: Page;

  beforeAll(async () => {
    page = await (await site.browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    await serve(page);
  }, BROWSER_HOOK_MS);

  afterEach(async () => {
    await closeLeftOpen(page);
  });

  afterAll(async () => {
    await page?.context().close();
  });

  test("narrows to what the choices show, marks the hits and keeps the headings of what stays", async () => {
    await page.click("#long");
    await page.waitForSelector(FIELD);

    await page.keyboard.type("RI");
    await listedAs(page, ["# North", "Riga", "# South", "Madrid"]);
    expect(await page.$$eval(`${LIST} mark`, (marks) => marks.map((mark) => mark.textContent))).toEqual(["Ri", "ri"]);

    // A city's label alone tells it apart, so the line under it is not shown, and what is not shown is
    // not searched.
    await page.fill(FIELD, "warm");
    await listedAs(page, []);

    await page.fill(FIELD, "zzz");
    await listedAs(page, []);
    await saysEmpty(page, "Nothing found");

    // Opening again clears the words, so the list opens whole.
    await close(page);
    await page.click("#long");
    await page.waitForSelector(FIELD);
    expect(await page.inputValue(FIELD)).toBe("");
    await listedWhole(page);
    await close(page);
  });

  test("names every value chosen from the road's answers once a later answer finds none of them", async () => {
    await page.click("#members");
    await page.waitForSelector(FIELD);

    for (const [typed, name] of [["ada", "Ada Byron"], ["grace", "Grace Hill"]] as const) {
      await page.fill(FIELD, typed);
      await listedAs(page, [name]);
      await page.keyboard.press("Enter");
    }

    await page.fill(FIELD, "zzz");
    await saysEmpty(page, "Nothing found");
    expect(await page.$eval("#members [data-slot=value]", (value) => value.textContent?.trim())).toBe("Ada Byron, Grace Hill");
    await close(page);
  });

  test("asks the road for a list found on the server, and says when nothing came back and when it refused", async () => {
    await page.click("#found");
    await page.waitForSelector(FIELD);
    await saysEmpty(page, "No choices");

    await page.keyboard.type("al");
    await listedAs(page, ["Alan Moor"]);

    await page.fill(FIELD, "a");
    await listedAs(page, ["Ada Byron", "Alan Moor", "Grace Hill", "Linus Park"]);

    await page.fill(FIELD, "zzz");
    await saysEmpty(page, "Nothing found");

    await page.fill(FIELD, "fail");
    await saysEmpty(page, "Search failed");

    // The first answer to the words typed is awaited under a skeleton, a busy status with no words.
    await page.fill(FIELD, "slow");
    await page.waitForSelector(`${LIST} [data-slot=empty] [role=status][aria-busy=true]`, { timeout: 3_000 });
    expect(await page.$eval(`${LIST} [data-slot=empty]`, (empty) => empty.querySelector("[aria-hidden=true]") !== null)).toBe(true);
    await page.evaluate(() => (window as unknown as { letAnswerGo: () => void }).letAnswerGo());
    await listedAs(page, ["Sam Lowe"]);

    await page.fill(FIELD, "ada");
    await listedAs(page, ["Ada Byron"]);
    await page.keyboard.press("Enter");
    await page.waitForSelector(LIST, { state: "detached" });
  });

  test("ends a value at a separator, at Enter with nothing highlighted and at a paste cut there, clearing the search each time", async () => {
    await page.click("#cut");
    await page.waitForSelector(FIELD);

    // At a separator the words before it are a new value, or the choice they name.
    await page.keyboard.type("Cooking,");
    await takenAs(page, ["Cooking"]);
    await page.keyboard.type(" drawing ;");
    await takenAs(page, ["Cooking", "Drawing"]);

    // While the road is asked nothing stands highlighted, so Enter ends the words too.
    await page.fill(FIELD, "slow tag");
    await page.waitForSelector(`${LIST} [data-slot=empty] [role=status]`, { timeout: 3_000 });
    await page.keyboard.press("Enter");
    await takenAs(page, ["Cooking", "Drawing", "slow tag"]);

    // A paste holding separators or line breaks is cut there, joined to the words already typed.
    await page.keyboard.type("Gar");
    expect(await pasted(page, "dening; Writing\nRowing")).toBe(true);
    await takenAs(page, ["Cooking", "Drawing", "slow tag", "Writing", "Gardening", "Rowing"]);
    expect(await pasted(page, "Reading")).toBe(false);
    await close(page);
  });

  test("takes the words left typed as a value once its list closes", async () => {
    await page.click("#cut");
    await page.waitForSelector(FIELD);
    await page.keyboard.type("Hiking");
    await close(page);
    expect(JSON.parse((await page.textContent("#cut-value")) ?? "[]")).toContain("Hiking");
  });

  test("ends a value at a separator a keyboard hands over as text alone, or an input method commits with its word", async () => {
    const cdp = await page.context().newCDPSession(page);

    await page.click("#cut");
    await page.waitForSelector(FIELD);

    // A phone's keyboard names no key: the separator arrives as the text it writes.
    await page.keyboard.type("Sailing");
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Unidentified", windowsVirtualKeyCode: 229, text: "," });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Unidentified", windowsVirtualKeyCode: 229 });
    await takenAs(page, ["Sailing"]);

    // While a word is composed its separator stays in it, and the word is taken as it is committed.
    await cdp.send("Input.imeSetComposition", { text: "\uD64D,", selectionStart: 2, selectionEnd: 2 });
    expect(await page.$eval(FIELD, (input) => (input as HTMLInputElement).value)).toBe("\uD64D,");
    expect(JSON.parse((await page.textContent("#cut-value")) ?? "[]")).not.toContain("\uD64D");
    await cdp.send("Input.insertText", { text: "\uD64D," });
    await takenAs(page, ["Sailing", "\uD64D"]);

    await cdp.detach();
    await close(page);
  });

  test("lists, takes and names a choice of nothing, handing the screen the empty string for it", async () => {
    await page.click("#team");
    await listedAs(page, ["Nobody", "Design", "Research", "Support"]);

    await page.getByRole("option", { name: "Nobody" }).click();
    await page.waitForSelector(LIST, { state: "detached" });
    expect(await page.textContent("#team-value")).toBe('""');
    expect(await page.textContent("#team")).toContain("Nobody");

    // Opened again, the choice of nothing stands chosen and another can be taken in its place.
    await page.click("#team");
    expect(await page.getByRole("option", { name: "Nobody" }).getAttribute("aria-selected")).toBe("true");
    await page.getByRole("option", { name: "Support" }).click();
    await page.waitForSelector(LIST, { state: "detached" });
    expect(await page.textContent("#team-value")).toBe('"support"');
  });
});

describe.skipIf(!ready)("the one select under a finger at a phone's width", () => {
  let touch: TouchSession;

  beforeAll(async () => {
    touch = await openTouch({ device: "Galaxy S24" });
    await standInSystemBack(touch.page);
    await serve(touch.page);
  }, BROWSER_HOOK_MS);

  afterEach(async () => {
    await closeLeftOpen(touch.page);
  });

  afterAll(async () => {
    await touch?.close();
  });

  test("closes its list on the back gesture and leaves the page where it was", async () => {
    const { page } = touch;
    const address = page.url();

    await touch.tap(await centreOf(page, "#long"));
    await page.waitForSelector(FIELD);
    await pressSystemBack(page);
    await page.waitForSelector(LIST, { state: "detached", timeout: 3_000 });
    expect(page.url()).toBe(address);
    expect(await page.$("#long")).not.toBeNull();
  });

  test("closes only its list when a finger taps the dialog or the drawer it stands in", async () => {
    const { page } = touch;
    const menu = `${LIST}:has([role=option])`;
    const holder = "[role=dialog]";

    for (const { opener, select } of [
      { opener: "#open-dialog", select: "#in-dialog" },
      { opener: "#open-drawer", select: "#in-drawer" }
    ]) {
      await touch.tap(await centreOf(page, opener));
      await page.waitForSelector(`${holder} ${select}`);
      // A drawer rises into place, so the finger waits for it to stand where it is measured.
      await page.$eval(holder, async (element) => await Promise.all(element.getAnimations({ subtree: true }).map(async (motion) => await motion.finished)));
      await touch.tap(await centreOf(page, select));
      await page.waitForSelector(menu);

      // The title presses nothing and stands outside the list alone. The list keeps the focus as the
      // finger lands there, and the tap closes the list it lands away from, the dialog or the drawer
      // standing.
      await touch.tap(await centreOf(page, `${holder} [data-slot=title]`));
      await page.waitForSelector(menu, { state: "detached" });
      await page.evaluate(async () => await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await page.$$eval(holder, (elements) => elements.map((element) => element.getAttribute("data-state")))).toEqual(["open"]);

      await close(page);
    }
  });
});

// Enter pressed while the road is asked for the words just typed, in a list of several values that
// ends values at its separators. The list then shows no entry,
// and the value the Enter takes redraws it at once with the first value chosen highlighted, as the
// library highlights a list whose value it did not change itself; the library's own Enter, heard
// around the search, would take that value back. The list changes at once for a reader who asked for
// less movement, so no entry still folding away stands in the way.
describe.skipIf(!ready)("the one select's Enter pressed while the road is asked", () => {
  test("takes the words as a value and lets no value already chosen go", async () => {
    const page = await (await site.browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" })).newPage();

    try {
      await serve(page);
      await page.click("#cut");
      await page.waitForSelector(FIELD);
      await page.keyboard.type("ann,");
      await takenAs(page, ["ann"]);
      await page.keyboard.type("bob,");
      await takenAs(page, ["ann", "bob"]);

      // The road answers "slo" with nothing, and holds its answer to "slow" for as long as the list
      // stands open.
      await page.keyboard.type("slo");
      await listedAs(page, ['Add "slo"']);
      await page.keyboard.type("w");
      await page.waitForSelector(`${LIST} [data-slot=empty] [role=status]`, { timeout: 3_000 });
      await listedAs(page, []);

      await page.keyboard.press("Enter");
      await takenAs(page, ["slow"]);
      expect(JSON.parse((await page.textContent("#cut-value")) ?? "[]")).toEqual(["ann", "bob", "slow"]);

      // An entry the list stands highlighted is still the one Enter takes.
      await page.keyboard.type("writ");
      await page.waitForFunction((selector) => document.querySelector(`${selector} [data-highlighted] [data-slot=itemLabel]`)?.textContent?.trim() === "Writing", LIST, {
        timeout: 3_000
      });
      await page.keyboard.press("Enter");
      await takenAs(page, ["Writing"]);
      expect(JSON.parse((await page.textContent("#cut-value")) ?? "[]")).toEqual(["ann", "bob", "slow", "Writing"]);
    } finally {
      await page.context().close();
    }
  });
});

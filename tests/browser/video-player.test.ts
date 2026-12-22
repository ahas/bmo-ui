import { describe, expect, test } from "bun:test";

import { devices } from "playwright-core";

import { ORIGIN, useHarness } from "./harness";
import { pressSystemBack, standInSystemBack } from "./system-back";
import { touchReady } from "./touch";

import type { BrowserContext, CDPSession, Page } from "playwright-core";
import type { VideoCall } from "./video-harness";

// The video player (`docs/components.md`, "The video player") driven by a real Chromium at a desktop's width, and
// a phone's for a finger. As a still in a message bubble, a press opens the full player large, playing and taking
// the sound from what played before, Escape and the back gesture close it, and a file that refuses says so. Full,
// its controls go while it plays, its keys and a finger's gestures move the video, and it enters and leaves full
// screen. The page's media elements keep their own clock, so nothing is fetched or played; the timers the player
// waits on run on the browser's installed clock. Skipped where the browser build is not on the machine.

const ready = touchReady();
// What the harness's media elements say of themselves.
const LENGTH_SECONDS = 100;

const STILL = "[data-video-still]";
const PLAYER = "[data-video-player]";
const CONTROLS = "[data-video-controls]";

type Width = "desktop" | "mobile";

const site = useHarness("video");

interface Session {
  context: BrowserContext;
  page: Page;
  cdp: CDPSession;
}

// The page in one size of the player, at one width. A page whose timers the test moves installs
// the browser's clock before anything runs.
async function session(size: "still" | "full", width: Width, options: { clock?: boolean } = {}): Promise<Session> {
  const context = await site.browser.newContext(width === "desktop" ? { viewport: { width: 1280, height: 800 } } : { ...devices["Galaxy S24"] });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await site.serve(page);

  if (options.clock) await page.clock.install();

  await standInSystemBack(page);
  await page.goto(`${ORIGIN}/?size=${size}`);
  await page.locator(size === "still" ? STILL : PLAYER).first().waitFor();

  return { context, page, cdp };
}

interface Point {
  x: number;
  y: number;
}

async function touch(cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", at?: Point): Promise<void> {
  await cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: at === undefined ? [] : [{ x: Math.round(at.x), y: Math.round(at.y), radiusX: 6, radiusY: 6, force: 1, id: 1 }]
  });
}

async function tap(cdp: CDPSession, at: Point): Promise<void> {
  await touch(cdp, "touchStart", at);
  await touch(cdp, "touchEnd");
}

async function drag(cdp: CDPSession, from: Point, to: Point): Promise<void> {
  await touch(cdp, "touchStart", from);

  for (let step = 1; step <= 8; step += 1) await touch(cdp, "touchMove", { x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 });

  await touch(cdp, "touchEnd");
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function box(page: Page, selector: string): Promise<Box> {
  const found = await page.locator(selector).first().boundingBox();

  if (found === null) throw new Error(`${selector} is not on the screen`);

  return found;
}

// A point on the picture, as shares of its width and height.
async function on(page: Page, selector: string, across: number, down: number): Promise<Point> {
  const at = await box(page, selector);

  return { x: at.x + at.width * across, y: at.y + at.height * down };
}

interface Clip {
  time: number;
  paused: boolean;
  rate: number;
}

async function clip(page: Page, selector: string): Promise<Clip> {
  return page.$eval(selector, (element) => {
    const media = element as HTMLMediaElement;

    return { time: media.currentTime, paused: media.paused, rate: media.playbackRate };
  });
}

async function controlsShown(page: Page, within = PLAYER): Promise<boolean> {
  return (await page.$eval(`${within} ${CONTROLS}`, (element) => element.getAttribute("aria-hidden"))) === null;
}

async function said(page: Page, within = PLAYER): Promise<string> {
  return (await page.textContent(`${within} [data-video-said]`)) ?? "";
}

async function calls(page: Page): Promise<VideoCall[]> {
  return page.evaluate(() => window.videoCalls);
}

describe.skipIf(!ready)("the still in a message bubble", () => {
  test("opens the full player large on a press, playing and taking the sound from what played", async () => {
    const { context, page } = await session("still", "desktop");

    await page.$eval("[data-sound]", (element) => void (element as HTMLMediaElement).play());

    await page.click(`[data-bubble='wide'] ${STILL}`);

    const dialog = page.getByRole("dialog", { name: "wide.mp4" });

    await dialog.getByRole("region", { name: "wide.mp4 player" }).waitFor();

    const large = await box(page, `[role=dialog] ${PLAYER}`);
    const viewport = page.viewportSize()!;

    expect((await clip(page, `[role=dialog] ${PLAYER} video`)).paused).toBe(false);
    expect((await clip(page, "[data-sound]")).paused).toBe(true);
    expect(large.width).toBe(viewport.width);
    expect(large.height).toBeGreaterThan(viewport.height / 2);
    await context.close();
  });

  test("closes its large view on Escape and on the back gesture, telling where it stood", async () => {
    const { context, page } = await session("still", "desktop");
    const still = `[data-bubble='tall'] ${STILL}`;

    await page.click(still);
    await page.locator(`[role=dialog] ${PLAYER}`).waitFor();
    await page.keyboard.press("Escape");
    await page.locator("[role=dialog]").waitFor({ state: "detached" });

    expect((await calls(page)).at(-1)).toEqual({ name: "position", args: [0, 0] });

    await page.click(still);
    await page.locator(`[role=dialog] ${PLAYER}`).waitFor();
    await pressSystemBack(page);
    await page.locator("[role=dialog]").waitFor({ state: "detached" });
    await context.close();
  });

  test("says why in place of its play mark where its file refuses", async () => {
    const { context, page } = await session("still", "desktop");
    const scope = "[data-bubble='broken']";

    await page.locator(`${scope} [data-video-failed]`).waitFor();

    expect(await page.textContent(`${scope} [data-video-failed]`)).toBe("The video could not be played");
    expect(await page.locator(`${scope} [data-video-play], ${scope} [data-video-skeleton]`).count()).toBe(0);
    await context.close();
  });
});

// Full screen takes its history entry after it stands, and a back pressed before that leaves the page.
async function backTakenUp(page: Page): Promise<void> {
  await page.waitForFunction(() => (history.state as Record<string, unknown> | null)?.bmoLayer !== undefined);
}

describe.skipIf(!ready)("the full player", () => {
  test("lets its controls go while it plays and tells where it stands", async () => {
    const { context, page } = await session("full", "desktop", { clock: true });

    await page.click("[data-video-start]");

    expect((await clip(page, `${PLAYER} video`)).paused).toBe(false);
    expect(await controlsShown(page)).toBe(true);

    await page.clock.runFor(5_100);

    expect(await controlsShown(page)).toBe(false);
    expect((await calls(page)).filter((call) => call.name === "position")).toEqual([{ name: "position", args: [7, 0] }]);
    await context.close();
  });

  test("plays and pauses on a mouse press, and its keys skip by j and l, nudge by the arrows, step the volume and turn on subtitles", async () => {
    const { context, page } = await session("full", "desktop");
    const video = `${PLAYER} video`;

    const picture = await on(page, video, 0.2, 0.3);

    await page.mouse.click(picture.x, picture.y);
    expect((await clip(page, video)).paused).toBe(false);

    await page.keyboard.press("l");
    await page.keyboard.press("l");
    await page.keyboard.press("j");
    expect((await clip(page, video)).time).toBe(10);
    expect(await said(page)).toBe("Back 10 seconds");

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    expect((await clip(page, video)).time).toBe(15);
    expect(await said(page)).toBe("Back 5 seconds");

    await page.keyboard.press("ArrowDown");
    expect(await said(page)).toMatch(/^Volume \d+%$/);

    await page.keyboard.press("c");
    expect(await said(page)).toBe("Subtitles English");

    await page.keyboard.press(" ");
    expect((await clip(page, video)).paused).toBe(true);
    await context.close();
  });

  test("leaves full screen on the back gesture and on Escape, the page staying where it stands", async () => {
    const { context, page } = await session("full", "desktop");
    const address = page.url();
    const inFullscreen = () => page.waitForFunction(() => document.fullscreenElement?.matches("[data-video-player]") === true);
    const outOfFullscreen = () => page.waitForFunction(() => document.fullscreenElement === null);

    await page.click("[data-video-fullscreen]");
    await inFullscreen();
    await backTakenUp(page);
    await pressSystemBack(page);
    await outOfFullscreen();

    expect(page.url()).toBe(address);
    expect(await page.getAttribute("[data-video-fullscreen]", "aria-label")).toBe("Full screen");

    await page.keyboard.press("f");
    await inFullscreen();
    await page.keyboard.press("Escape");
    await outOfFullscreen();

    expect(page.url()).toBe(address);
    await context.close();
  });

  test("stands the host's control before full screen, pressed by a press and by its key, and named by what it does now", async () => {
    const { context, page } = await session("full", "desktop");
    const control = `${PLAYER} [data-video-control='wide']`;
    const buttons = await page.$$eval(`${PLAYER} ${CONTROLS} button`, (found) => found.map((one) => one.getAttribute("data-video-control") ?? (one.hasAttribute("data-video-fullscreen") ? "fullscreen" : "")));

    expect(buttons.slice(-2)).toEqual(["wide", "fullscreen"]);
    expect(await page.getAttribute(control, "aria-label")).toBe("Wide view");

    await page.click(control);

    expect(await page.getAttribute(control, "aria-label")).toBe("Narrow view");

    await page.keyboard.press("t");

    expect(await page.getAttribute(control, "aria-label")).toBe("Wide view");
    expect((await calls(page)).filter((one) => one.name === "control")).toHaveLength(2);

    await page.hover(control);

    expect((await page.locator("[role=tooltip]").first().textContent())?.replace(/\s+/g, " ").trim()).toBe("Wide view t");
    await context.close();
  });

  test("stays standing as its host moves to the next video, in full screen, telling where the last one stood and going back where the host went", async () => {
    const { context, page } = await session("full", "desktop");
    const video = `${PLAYER} video`;

    await page.click("[data-video-start]");
    await page.$eval(video, (element) => {
      (element as HTMLMediaElement).currentTime = 30;
    });
    await page.click("[data-video-fullscreen]");
    await page.waitForFunction(() => document.fullscreenElement?.matches("[data-video-player]") === true);
    await page.evaluate(() => window.handOn());
    await page.waitForFunction(() => document.querySelector("[data-video-player] video")?.getAttribute("src") === "/videos/harbour.mp4");

    expect((await calls(page)).filter((one) => one.name === "position").at(-1)).toEqual({ name: "position", args: [7, 30] });
    expect(await page.evaluate(() => document.fullscreenElement?.matches("[data-video-player]") === true)).toBe(true);
    expect(await page.locator("[data-video-start]").count()).toBe(1);

    // Going back leaves full screen where the host went, not the address before it.
    const moved = page.url();

    await backTakenUp(page);
    await pressSystemBack(page);
    await page.waitForFunction(() => document.fullscreenElement === null);

    expect(page.url()).toBe(moved);
    await context.close();
  });

  test("skips ten seconds on a double tap of either half", async () => {
    const { context, page, cdp } = await session("full", "mobile", { clock: true });
    const video = `${PLAYER} video`;

    await page.$eval(video, (element) => void ((element as HTMLMediaElement).currentTime = 50));

    const left = await on(page, video, 0.25, 0.3);
    const right = await on(page, video, 0.75, 0.3);

    await tap(cdp, left);
    await tap(cdp, left);
    expect((await clip(page, video)).time).toBe(40);
    expect(await page.textContent("[data-video-cue]")).toBe("Back 10 seconds");

    await page.clock.runFor(1_000);
    await tap(cdp, right);
    await tap(cdp, right);
    expect((await clip(page, video)).time).toBe(50);
    await context.close();
  });

  test("moves the position on a sideways drag and the volume on a drag down its right half", async () => {
    const { context, page, cdp } = await session("full", "mobile");
    const video = `${PLAYER} video`;

    await drag(cdp, await on(page, video, 0.2, 0.3), await on(page, video, 0.7, 0.3));
    expect((await clip(page, video)).time).toBeCloseTo(LENGTH_SECONDS / 2, 0);

    await drag(cdp, await on(page, video, 0.8, 0.1), await on(page, video, 0.8, 0.5));
    expect(await said(page)).toMatch(/^Volume \d+%$/);
    expect((await clip(page, video)).time).toBeCloseTo(LENGTH_SECONDS / 2, 0);
    await context.close();
  });
});

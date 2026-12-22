import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright-core";

import { BROWSER_HOOK_MS, touchReady } from "./touch";

import type { Browser, Page } from "playwright-core";

// The audio player as a custom element (`docs/components.md`, "The audio player as an element"), built
// as `bun run elements` builds it and loaded by a page that is no app of the layer's: a page in a sandbox
// of its own origin, which may load scripts and sounds over the web and fetch only its own address, as a
// hosted page is let. The element mounts where the page writes it, plays its sound, opens its volume
// inside itself, and stops for another one starting. It asks nothing of its file until it is played or
// the waveform's read gives no length. Skipped where the browser build is not on the
// machine, as every browser check is.

const ready = touchReady();
const ROOT = new URL("../../", import.meta.url).pathname;

// A tone of a few seconds, as a WAV file: a sound any browser plays with no codec of its own.
function tone(seconds = 1): Uint8Array {
  const rate = 8000;
  const samples = rate * seconds;
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const ascii = (at: number, text: string) => [...text].forEach((letter, step) => view.setUint8(at + step, letter.charCodeAt(0)));

  ascii(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  ascii(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, samples * 2, true);

  for (let at = 0; at < samples; at += 1) {
    view.setInt16(44 + at * 2, Math.round(Math.sin((at / rate) * 2 * Math.PI * 440) * 12000 * (at / samples)), true);
  }

  return bytes;
}

const WORDS = {
  common: {
    action: { play: "Play", pause: "Pause", mute: "Mute", unmute: "Unmute" },
    label: { volume: "Volume", play_position: "Place", unplayable: "Cannot play" },
    aria: { download_named: "Download {name}" },
    status: { loading: "Loading" }
  }
};

// The page: its own words around two players, the script loaded by address, and the element defined
// once the script has run.
const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<script src="/bmo-audio-player.js" defer></script>
<script>document.addEventListener("DOMContentLoaded", () => BmoAudioPlayer.define({ words: ${JSON.stringify(WORDS)} }));</script>
</head><body><p>Listen</p>
<bmo-audio-player id="one" src="/tone.wav" name="tone.wav" scheme="dark"></bmo-audio-player>
<bmo-audio-player id="two" src="/tone.wav?again" scheme="light"></bmo-audio-player>
</body></html>`;

// What a hosted page is let do, with the web its scripts and sounds come from being this server.
const POLICY = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' http:; style-src 'unsafe-inline'; img-src data: blob:; media-src http:; connect-src 'self'";

// Where the page is opened: an address the browser is answered for by the test itself.
const ORIGIN = "http://page.test";

let out = "";
let browser: Browser;
let page: Page;
const refused: string[] = [];

beforeAll(async () => {
  if (!ready) return;

  out = mkdtempSync(join(tmpdir(), "bmo-ui-elements-"));

  const built = Bun.spawnSync(["bun", "x", "vite", "build", "--config", "elements.config.ts", "--outDir", out, "--logLevel", "error"], { cwd: ROOT });

  if (built.exitCode !== 0) throw new Error(`the element build failed: ${built.stderr.toString()}`);

  const [script, sound] = [await Bun.file(join(out, "bmo-audio-player.js")).text(), Buffer.from(tone())];

  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 640, height: 480 } });
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;

    if (path === "/bmo-audio-player.js") return route.fulfill({ contentType: "text/javascript", body: script });
    // The waveform is fetched from a page of an origin of its own, so the sound answers any origin.
    if (path === "/tone.wav") return route.fulfill({ contentType: "audio/wav", headers: { "access-control-allow-origin": "*" }, body: sound });

    return route.fulfill({ contentType: "text/html; charset=utf-8", headers: { "content-security-policy": POLICY }, body: PAGE });
  });
  page.on("console", (message) => {
    if (message.type() === "error") refused.push(message.text());
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForFunction(() => document.querySelector("#two")?.shadowRoot?.querySelector("[data-attachment]") !== null);
}, BROWSER_HOOK_MS);

afterAll(async () => {
  await browser?.close();

  if (out !== "") rmSync(out, { recursive: true, force: true });
}, BROWSER_HOOK_MS);

// Whether each element's own sound is playing, in the page's order.
async function playing(): Promise<boolean[]> {
  return page.evaluate(() => [...document.querySelectorAll("bmo-audio-player")].map((element) => element.shadowRoot?.querySelector("audio")?.paused === false));
}

describe.skipIf(!ready)("the audio player as an element", () => {
  test("mounts the player where the page wrote it, inside a shadow root, named and on its scheme's ground", async () => {
    const seen = await page.evaluate(() => {
      const one = document.querySelector("#one")!.shadowRoot!;
      const two = document.querySelector("#two")!.shadowRoot!;

      return {
        names: [one, two].map((root) => root.querySelector("[data-attachment]")?.getAttribute("aria-label")),
        grounds: [one, two].map((root) => root.querySelector(".audio-element")?.className),
        sources: [one, two].map((root) => root.querySelector("audio")?.getAttribute("src")),
        lightDocument: document.querySelectorAll("[data-attachment]").length
      };
    });

    expect(seen.names).toEqual(["tone.wav", "tone.wav"]);
    expect(seen.grounds.map((name) => name?.split(" ")[0])).toEqual(["dark", "light"]);
    expect(seen.sources).toEqual(["/tone.wav", "/tone.wav?again"]);
    expect(seen.lightDocument).toBe(0);
  });

  test("plays its sound from its address, and one starting stops the other", async () => {
    await page.locator("#one button.rounded-full").click();
    await page.waitForFunction(() => (document.querySelector("#one")!.shadowRoot!.querySelector("audio")!.currentTime ?? 0) > 0.1);
    expect(await playing()).toEqual([true, false]);

    await page.locator("#two button.rounded-full").click();
    await page.waitForFunction(() => document.querySelector("#one")!.shadowRoot!.querySelector("audio")!.paused);
    expect(await playing()).toEqual([false, true]);

    await page.evaluate(() => (document.querySelector("#two") as HTMLElement & { pause: () => void }).pause());
    expect(await playing()).toEqual([false, false]);
  });

  test("draws its waveform from the sound it fetched", async () => {
    await page.waitForFunction(() => new Set([...document.querySelector("#one")!.shadowRoot!.querySelectorAll("[role=slider] > span:not([aria-hidden])")].map((bar) => (bar as HTMLElement).style.height)).size > 1);
  });

  test("opens its volume inside itself, a mute toggle and a slider", async () => {
    await page.locator("#one [data-volume]").click();

    const opened = await page.evaluate(() => {
      const root = document.querySelector("#one")!.shadowRoot!;

      return { slider: root.querySelectorAll("[role=slider]").length, mute: root.querySelector("button[aria-label=Mute]") !== null, outside: document.body.querySelectorAll("[role=dialog]").length };
    });

    expect(opened).toEqual({ slider: 2, mute: true, outside: 0 });
  });

  test("loads nothing but its script and its sound", () => {
    expect(refused).toEqual([]);
  });
});

// A page of players written one at a time, each test's own address telling its requests apart: a sound
// is three seconds, except one the waveform cannot fetch (two), one answered late (one) and one nothing
// can fetch.
describe.skipIf(!ready)("the audio player as an element, and what it asks of its sound", () => {
  const asked: { address: string; type: string }[] = [];
  const held: (() => void)[] = [];
  let loading: Page;

  const askedAs = (address: string, type: string) => asked.filter((one) => one.address === address && one.type === type).length;

  async function stand(address: string): Promise<void> {
    await loading.evaluate((src) => {
      const element = document.createElement("bmo-audio-player");

      element.id = "sound";
      element.setAttribute("src", src);
      document.body.replaceChildren(element);
    }, address);
    await loading.locator("#sound [data-attachment] p").waitFor();
  }

  const hand = (address: string) => loading.evaluate((src) => document.querySelector("#sound")!.setAttribute("src", src), address);

  // Until the meta line says these words and nothing on it is still loading.
  async function says(words: string): Promise<void> {
    await loading.waitForFunction((wanted) => {
      const root = document.querySelector("#sound")!.shadowRoot!;

      return root.querySelector("[data-attachment] p")?.textContent?.trim() === wanted && root.querySelector("[aria-busy]") === null;
    }, words);
  }

  beforeAll(async () => {
    const script = await Bun.file(join(out, "bmo-audio-player.js")).text();

    loading = await browser.newPage({ viewport: { width: 640, height: 480 } });
    await loading.route(`${ORIGIN}/**`, async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const address = url.pathname + url.search;
      const type = request.resourceType();

      if (url.pathname === "/bmo-audio-player.js") return route.fulfill({ contentType: "text/javascript", body: script });
      if (!url.pathname.endsWith(".wav")) return route.fulfill({ contentType: "text/html; charset=utf-8", headers: { "content-security-policy": POLICY }, body: PAGE });

      asked.push({ address, type });

      if (url.pathname === "/gone.wav") return route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" } });
      if (url.pathname === "/unread.wav" && type === "fetch") return route.abort();
      if (url.pathname === "/held.wav") await new Promise<void>((release) => held.push(release));

      const sound = Buffer.from(tone(url.pathname === "/unread.wav" ? 2 : url.pathname === "/held.wav" ? 1 : 3));
      // A browser seeks only in a sound whose server answers for a part of it.
      const from = /bytes=(\d+)-/.exec(request.headers()["range"] ?? "")?.[1];

      return route.fulfill({
        status: from === undefined ? 200 : 206,
        contentType: "audio/wav",
        headers: {
          "access-control-allow-origin": "*",
          "accept-ranges": "bytes",
          ...(from === undefined ? {} : { "content-range": `bytes ${from}-${sound.length - 1}/${sound.length}` })
        },
        body: sound.subarray(Number(from ?? 0))
      });
    });
    await loading.goto(`${ORIGIN}/`);
    await loading.waitForFunction(() => document.querySelector("#two")?.shadowRoot?.querySelector("[data-attachment]") !== null);
  }, BROWSER_HOOK_MS);

  afterAll(async () => {
    held.splice(0).forEach((release) => release());
    await loading?.close();
  }, BROWSER_HOOK_MS);

  test("shares one document head among its players", async () => {
    const heads = await loading.evaluate(() => {
      const [one, two] = [...document.querySelectorAll("bmo-audio-player")].map(
        (element) => (element as unknown as { _app: { _context: { provides: { usehead?: object } } } })._app._context.provides.usehead
      );

      return { held: one !== undefined, same: one === two };
    });

    expect(heads).toEqual({ held: true, same: true });
  });

  test("asks its file for nothing until it is pressed, its length read off the waveform", async () => {
    await stand("/long.wav?rest");
    await says("00:03");
    expect(askedAs("/long.wav?rest", "fetch")).toBe(1);
    expect(askedAs("/long.wav?rest", "media")).toBe(0);

    await loading.locator("#sound button.rounded-full").click();
    await loading.waitForFunction(() => document.querySelector("#sound")!.shadowRoot!.querySelector("audio")!.currentTime > 0);
    expect(askedAs("/long.wav?rest", "media")).toBeGreaterThan(0);
  });

  test("leaves a resting sound element unpaused, and plays one just written", async () => {
    await stand("/long.wav?still");

    const pauses = await loading.evaluate(() => {
      const element = document.querySelector("#sound") as HTMLElement & { pause: () => void };
      const audio = element.shadowRoot!.querySelector("audio")!;
      let count = 0;

      audio.pause = () => {
        count += 1;
      };
      element.pause();
      delete (audio as { pause?: unknown }).pause;

      return count;
    });

    expect(pauses).toBe(0);

    const played = await loading.evaluate(async () => {
      const element = document.createElement("bmo-audio-player") as HTMLElement & { play: () => Promise<void> };

      element.setAttribute("src", "/long.wav?written");
      document.body.replaceChildren(element);
      await element.play();

      return element.shadowRoot!.querySelector("audio")?.paused === false;
    });

    expect(played).toBe(true);
  });

  test("starts from the place sought on the waveform before its first play", async () => {
    await stand("/long.wav?sought");
    await says("00:03");

    const wave = (await loading.locator("#sound [role=slider]").boundingBox())!;

    await loading.mouse.click(wave.x + wave.width / 2, wave.y + wave.height / 2);
    await loading.evaluate(() => {
      const audio = document.querySelector("#sound")!.shadowRoot!.querySelector("audio")!;

      audio.addEventListener("playing", () => (audio.dataset.from = String(audio.currentTime)), { once: true });
    });
    await loading.locator("#sound button.rounded-full").click();
    await loading.waitForFunction(() => document.querySelector("#sound")!.shadowRoot!.querySelector("audio")!.dataset.from !== undefined);

    expect(await loading.evaluate(() => Number(document.querySelector("#sound")!.shadowRoot!.querySelector("audio")!.dataset.from))).toBeGreaterThan(1.3);
  });

  test("plays another address from its start, whatever was sought in the last one", async () => {
    await stand("/long.wav?left");
    await says("00:03");

    const wave = (await loading.locator("#sound [role=slider]").boundingBox())!;

    await loading.mouse.click(wave.x + wave.width / 2, wave.y + wave.height / 2);
    await hand("/long.wav?fresh");
    await says("00:03");
    await loading.evaluate(() => {
      const audio = document.querySelector("#sound")!.shadowRoot!.querySelector("audio")!;

      audio.addEventListener("playing", () => (audio.dataset.from = String(audio.currentTime)), { once: true });
    });
    await loading.locator("#sound button.rounded-full").click();
    await loading.waitForFunction(() => document.querySelector("#sound")!.shadowRoot!.querySelector("audio")!.dataset.from !== undefined);

    expect(await loading.evaluate(() => Number(document.querySelector("#sound")!.shadowRoot!.querySelector("audio")!.dataset.from))).toBeLessThan(1);
  });

  test("asks the element for the length where the waveform cannot be read", async () => {
    await stand("/unread.wav");
    await says("00:02");
    expect(askedAs("/unread.wav", "media")).toBeGreaterThan(0);
  });

  test("says it cannot play a sound nothing can fetch", async () => {
    await stand("/gone.wav");
    await says("Cannot play");
  });

  test("starts over when handed another address, dropping what was read of the last one", async () => {
    await stand("/unread.wav?first");
    await says("00:02");
    await hand("/long.wav?next");
    await says("00:03");
    expect(askedAs("/long.wav?next", "media")).toBe(0);

    await hand("/gone.wav?then");
    await says("Cannot play");
    await hand("/held.wav");
    await loading.waitForFunction(() => document.querySelector("#sound")!.shadowRoot!.querySelector("[aria-busy]") !== null);
    await hand("/long.wav?last");
    await says("00:03");

    // The address left behind answers late: once its sound is decoded, its length is still not taken.
    await loading.evaluate(() => {
      const decode = OfflineAudioContext.prototype.decodeAudioData;

      OfflineAudioContext.prototype.decodeAudioData = function (this: OfflineAudioContext, bytes: ArrayBuffer) {
        return decode.call(this, bytes).finally(() => setTimeout(() => (document.body.dataset.late = "")));
      };
    });
    held.splice(0).forEach((release) => release());
    await loading.waitForFunction(() => document.body.dataset.late !== undefined);
    await says("00:03");
  });
});

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chromium } from "playwright-core";

import { isDiagram } from "~/domain/diagram";
import { diagramPlace, fencedBlock, fencedRules } from "./fenced-block";
import { BROWSER_HOOK_MS, touchReady } from "./touch";

import type { Browser, Page } from "playwright-core";

// A Mermaid block in a text, drawn as the picture it describes (`docs/components.md`, "Code and
// files"). Drawing needs a real layout — Mermaid measures every word it places — so it is checked
// in a real browser, with the drawing built as the layer ships it and the layer's own rules for the
// place; skipped where the browser build is not on the machine.

const ready = touchReady();
const built = ready ? await Bun.build({ entrypoints: [new URL("../../app/domain/diagram.ts", import.meta.url).pathname], target: "browser" }) : null;
const script = built === null ? "" : await built.outputs[0]!.text();

let browser: Browser;
let page: Page;

// The labels are Hangul, so the picture is seen to carry words Mermaid has to measure.
const ITEM = "\ud56d\ubaa9\uc73c\ub85c \uc62c\ub9bc";
const FLOW = ["flowchart TD", `  A[\uc694\uccad] --> B[${ITEM}]`, "  B --> C[\uc791\uc5c5]"].join("\n");
// A flow laid out far wider than the column.
const WIDE = ["flowchart LR", ...Array.from({ length: 8 }, (_, at) => `  N${at}[a box with a long label ${at}] --> N${at + 1}`)].join("\n");

interface Seen {
  drawn: string | null;
  failed: boolean;
  svgs: number;
  words: string;
  width: number | null;
  sourceShown: boolean;
}

async function drawn(html: string): Promise<Seen> {
  return page.evaluate(
    async (shown) => {
      const out = document.getElementById("out")!;

      out.innerHTML = shown;
      await (window as unknown as { draw: () => Promise<void> }).draw();

      const place = out.querySelector<HTMLElement>("div[data-diagram]");
      const svg = place?.querySelector("svg") ?? null;

      return {
        drawn: place?.dataset.drawn ?? null,
        failed: place?.dataset.failed !== undefined,
        svgs: out.querySelectorAll("svg").length,
        words: svg?.textContent ?? "",
        width: svg === null ? null : Number(svg.getAttribute("width")),
        sourceShown: place?.querySelector("pre")?.checkVisibility() ?? false
      };
    },
    html
  );
}

describe.skipIf(!ready)("a diagram in a text", () => {
  beforeAll(async () => {
    expect(built?.success).toBe(true);

    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 412, height: 915 } });
    await page.setContent(`<style>${fencedRules()}</style><div id="out" class="markdown" style="width: 380px"></div>`);
    await page.addScriptTag({ type: "module", content: `${script}\nwindow.draw = () => drawDiagrams(document.getElementById("out"), false);` });
    await page.waitForFunction(() => "draw" in window);
  }, BROWSER_HOOK_MS);

  afterAll(async () => {
    await browser?.close();
  }, BROWSER_HOOK_MS);

  test("is drawn as the picture, its Hangul words in it and its source put away", async () => {
    const seen = await drawn(diagramPlace(FLOW));

    expect(seen.drawn).toBe("neo");
    expect(seen.svgs).toBe(1);
    expect(seen.words).toContain(ITEM);
    expect(seen.sourceShown).toBe(false);
  }, 60_000);

  // The diagram's place with its zoom buttons as a host's renderer stands them.
  function zoomablePlace(source: string): string {
    const tools = ["out", "in", "fit"].map((towards) => `<button type="button" data-diagram-zoom="${towards}" aria-label="${towards}" data-tooltip="${towards}"></button>`).join("");

    return diagramPlace(source).replace(/<\/div>$/, `<div class="markdown-diagram-tools">${tools}</div></div>`);
  }

  // How the diagram stands zoomed: its transform, whether its place says it is zoomed, and which
  // zoom buttons have nothing left to do.
  async function zoomState(): Promise<{ transform: string; zoomed: boolean; disabled: string[] }> {
    return page.evaluate(() => {
      const place = document.querySelector<HTMLElement>("#out div[data-diagram]")!;

      return {
        transform: place.querySelector<SVGSVGElement>("svg")!.style.transform,
        zoomed: place.dataset.zoomed !== undefined,
        disabled: [...place.querySelectorAll<HTMLButtonElement>("[data-diagram-zoom]")].filter((button) => button.disabled).map((button) => button.dataset.diagramZoom!)
      };
    });
  }

  async function figureCentre(): Promise<{ x: number; y: number }> {
    const box = (await page.locator("#out .markdown-diagram-figure").boundingBox())!;

    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  test("moves a zoomed diagram under a drag, and the buttons zoom in, out and back to fitting", async () => {
    await drawn(zoomablePlace(WIDE));
    await page.click("#out [data-diagram-zoom=in]");
    await page.click("#out [data-diagram-zoom=in]");

    const zoomedIn = await zoomState();

    expect(zoomedIn.transform).toMatch(/scale\(2\.25\)/);

    const centre = await figureCentre();

    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    await page.mouse.move(centre.x + 30, centre.y + 10, { steps: 4 });
    await page.mouse.up();

    const dragged = await zoomState();

    expect(dragged.transform).not.toBe(zoomedIn.transform);
    expect(dragged.transform).toMatch(/^translate\(30px, 10px\)/);

    await page.click("#out [data-diagram-zoom=out]");
    expect((await zoomState()).transform).toMatch(/scale\(1\.5\)/);

    await page.click("#out [data-diagram-zoom=fit]");
    expect(await zoomState()).toEqual({ transform: "", zoomed: false, disabled: ["out", "fit"] });
  }, 60_000);

  test("leaves a source Mermaid refuses as the code it was written as", async () => {
    const seen = await drawn(diagramPlace("flowchart TD\n  A --> --> B["));

    expect(seen).toMatchObject({ drawn: null, failed: true, svgs: 0, sourceShown: true });
  }, 60_000);

  test("leaves a block in any other language as code", async () => {
    await drawn(fencedBlock("const a = 1;\n", "ts", "Copy"));

    const standing = await page.evaluate(() => ({
      figures: document.querySelectorAll("#out .markdown-diagram-figure").length,
      code: document.querySelectorAll("#out .markdown-code pre").length
    }));

    expect(standing).toEqual({ figures: 0, code: 1 });
  }, 60_000);
});

describe("which fenced block is a diagram", () => {
  test("is the one whose info string's first word is mermaid, in any case", () => {
    expect(isDiagram("mermaid")).toBe(true);
    expect(isDiagram(" Mermaid  title")).toBe(true);
    expect(isDiagram("ts")).toBe(false);
    expect(isDiagram(undefined)).toBe(false);
  });
});

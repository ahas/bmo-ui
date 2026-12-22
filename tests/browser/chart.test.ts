import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chromium } from "playwright-core";

import { isChart } from "~/domain/chart";
import { chartPlace, fencedRules } from "./fenced-block";
import { BROWSER_HOOK_MS, touchReady } from "./touch";

import type { Browser, Page } from "playwright-core";

// A chart block in a text, drawn as the chart its spec describes (`docs/components.md`, "Code and
// files"). Drawing needs a real layout — Vega measures the words it places and the chart takes its
// column's width — so it is checked in a real browser, with the drawing built as the layer ships it
// and the layer's own rules for the place; skipped where the browser build is not on the machine.
// The page forbids `eval`, so every chart here is drawn without it.

const ready = touchReady();
const built = ready ? await Bun.build({ entrypoints: [new URL("../../app/domain/chart.ts", import.meta.url).pathname], target: "browser" }) : null;
const script = built === null ? "" : await built.outputs[0]!.text();

let browser: Browser;
let page: Page;

type Draw = { draw: () => Promise<void> };

const ROWS = [
  { part: "Front", mm: 420 },
  { part: "Side", mm: 240 },
  { part: "Rear", mm: 120 }
];

const BARS = {
  data: { values: ROWS },
  mark: "bar",
  encoding: { x: { field: "part", type: "nominal", sort: null }, y: { field: "mm", type: "quantitative" } }
};

function spec(changes: object = {}): string {
  return JSON.stringify({ ...BARS, ...changes });
}

interface Seen {
  drawn: string | null;
  failed: boolean;
  svgs: number;
  column: number;
  width: number;
  sourceShown: boolean;
  pageScrolls: boolean;
}

async function seen(): Promise<Seen> {
  return page.evaluate(() => {
    const place = document.querySelector<HTMLElement>("#out div[data-chart]")!;
    const svg = place.querySelector("svg");

    return {
      drawn: place.dataset.drawn ?? null,
      failed: place.dataset.failed !== undefined,
      svgs: place.querySelectorAll("svg").length,
      column: place.clientWidth,
      width: svg?.getBoundingClientRect().width ?? 0,
      sourceShown: place.querySelector("pre")!.checkVisibility(),
      pageScrolls: document.documentElement.scrollWidth > window.innerWidth
    };
  });
}

async function drawn(source: string): Promise<Seen> {
  await page.evaluate((html) => (document.getElementById("out")!.innerHTML = html), chartPlace(source));
  await page.evaluate(async () => (window as unknown as Draw).draw());

  return seen();
}

describe.skipIf(!ready)("a chart in a text", () => {
  beforeAll(async () => {
    expect(built?.success).toBe(true);

    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 412, height: 915 } });
    await page.setContent(
      `<meta http-equiv="Content-Security-Policy" content="script-src 'unsafe-inline'"><style>${fencedRules()}</style><div id="out" class="markdown" style="width: 380px; color: rgb(63, 63, 70)"></div>`
    );
    await page.addScriptTag({ type: "module", content: `${script}\nwindow.draw = () => drawCharts(document.getElementById("out"), false);` });
    await page.waitForFunction(() => "draw" in window);
  }, BROWSER_HOOK_MS);

  afterAll(async () => {
    await browser?.close();
  }, BROWSER_HOOK_MS);

  test("is drawn as SVG across its column, its source kept in the place and put away", async () => {
    const shown = await drawn(spec());

    expect(shown).toEqual({ drawn: "light", failed: false, svgs: 1, column: 380, width: 380, sourceShown: false, pageScrolls: false });
    expect(await page.evaluate(() => document.querySelector("#out div[data-chart] > pre")!.textContent)).toBe(spec());
  }, 60_000);

  test("works a spec's expressions out on a page that forbids eval", async () => {
    const shown = await drawn(spec({ transform: [{ calculate: "datum.mm * 2", as: "twice" }], encoding: { x: BARS.encoding.x, y: { field: "twice", type: "quantitative" } } }));

    expect(shown.failed).toBe(false);
    expect(await page.evaluate(() => [...document.querySelectorAll("#out .role-axis-label text")].map((label) => label.textContent))).toContain("800");
  }, 60_000);

  test("leaves as code a source that is no spec Vega-Lite can draw", async () => {
    const unreadable = ['{"mark": "bar",', '["bar"]', "{}", spec({ $schema: "https://example.com/schema", mark: "no-such-mark" }), spec({ transform: [{ calculate: "nothing(1)", as: "b" }] })];
    // Vega tells this one to its logger while it lays the chart out, and throws nothing.
    const late = spec({ encoding: { x: BARS.encoding.x, y: { field: "mm", type: "quantitative", axis: { format: "q q" } } } });

    for (const source of [...unreadable, late]) {
      expect(await drawn(source), source).toMatchObject({ drawn: null, failed: true, svgs: 0, sourceShown: true });
    }
  }, 60_000);

  test("leaves as code a spec that names an address, and fetches nothing and links nowhere", async () => {
    const asked: string[] = [];
    const note = (request: { url(): string }) => asked.push(request.url());

    page.on("request", note);

    const address = "https://example.com/rows.json";
    const sources = [
      spec({ data: { url: address } }),
      spec({ transform: [{ lookup: "part", from: { data: { url: address }, key: "part", fields: ["mm"] } }] }),
      spec({ mark: { type: "image", url: address } }),
      JSON.stringify({ layer: [{ data: { url: address }, mark: "bar" }] })
    ];

    for (const source of sources) {
      expect(await drawn(source), source).toMatchObject({ drawn: null, failed: true, svgs: 0, sourceShown: true });
    }

    // A link is no address the spec names outright, so the drawing's own loader is what refuses it.
    const linked = await drawn(spec({ data: { values: ROWS.map((row) => ({ ...row, url: address })) }, encoding: { ...BARS.encoding, href: { field: "url" } } }));

    page.off("request", note);

    expect(linked).toMatchObject({ drawn: "light", svgs: 1 });
    expect(await page.evaluate(() => document.querySelectorAll("#out svg a").length)).toBe(0);
    expect(asked).toEqual([]);
  }, 60_000);
});

describe("which fenced block is a chart", () => {
  test("is the one whose info string's first word is chart, in any case", () => {
    expect(isChart("chart")).toBe(true);
    expect(isChart(" Chart  title")).toBe(true);
    expect(isChart("mermaid")).toBe(false);
    expect(isChart(undefined)).toBe(false);
  });
});

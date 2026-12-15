import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chromium } from "playwright-core";

import { isChart } from "~/domain/chart";
import { seriesColours } from "~/domain/diagram";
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

type Draw = { draw: (dark: boolean) => Promise<void> };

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

async function draw(dark: boolean): Promise<void> {
  await page.evaluate(async (night) => (window as unknown as Draw).draw(night), dark);
}

async function drawn(source: string, dark = false): Promise<Seen> {
  await page.evaluate((html) => (document.getElementById("out")!.innerHTML = html), chartPlace(source));
  await draw(dark);

  return seen();
}

// The fills of the bars drawn, in the order drawn.
async function bars(): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll("#out .mark-rect path")].map((bar) => bar.getAttribute("fill")!));
}

// How each name along the foot stands: its words and whether it is turned.
async function names(): Promise<{ words: string; turned: boolean }[]> {
  return page.evaluate(() => {
    const axis = [...document.querySelectorAll("#out .role-axis")].find((one) => one.getAttribute("aria-label")?.startsWith("X-axis"))!;

    return [...axis.querySelectorAll(".role-axis-label text")].map((label) => ({
      words: label.textContent ?? "",
      turned: (label.getAttribute("transform") ?? "").includes("rotate")
    }));
  });
}

describe.skipIf(!ready)("a chart in a text", () => {
  beforeAll(async () => {
    expect(built?.success).toBe(true);

    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 412, height: 915 } });
    await page.setContent(
      `<meta http-equiv="Content-Security-Policy" content="script-src 'unsafe-inline'"><style>${fencedRules()}</style><div id="out" class="markdown" style="width: 380px; color: rgb(63, 63, 70)"></div>`
    );
    await page.addScriptTag({ type: "module", content: `${script}\nwindow.draw = (dark) => drawCharts(document.getElementById("out"), dark);` });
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

  test("takes the house theme: the diagrams' hue for its bars, the text's colour for its words, rounded ends and no frame", async () => {
    await drawn(spec({ config: { background: "red", mark: { color: "red" } }, background: "red" }));

    const look = await page.evaluate(() => {
      const svg = document.querySelector("#out svg")!;
      const word = svg.querySelector(".role-axis-label text")!;

      return {
        word: getComputedStyle(word).fill,
        red: svg.outerHTML.includes('"red"'),
        // Vega rounds a bar's end by its own outline or, where the bars stack, by the shape its group is clipped to.
        rounded: [...svg.querySelectorAll("clipPath path, .mark-rect path")].some((shape) => shape.getAttribute("d")!.includes("C")),
        lines: svg.querySelectorAll(".role-axis-domain line, .role-axis-tick line").length
      };
    });

    expect(await bars()).toEqual(Array(3).fill(seriesColours(false)[0]!));
    expect(look).toEqual({ word: "rgb(63, 63, 70)", red: false, rounded: true, lines: 0 });
  }, 60_000);

  test("is drawn again in the dark theme when the page switches to it, and not at all in the same one", async () => {
    await drawn(spec());

    const figure = await page.evaluate(() => ((window as unknown as { first: Element | null }).first = document.querySelector("#out svg")) !== null);

    expect(figure).toBe(true);
    await draw(false);
    expect(await page.evaluate(() => (window as unknown as { first: Element }).first.isConnected)).toBe(true);

    await draw(true);

    expect(await seen()).toMatchObject({ drawn: "dark", svgs: 1 });
    expect(await bars()).toEqual(Array(3).fill(seriesColours(true)[0]!));
  }, 60_000);

  test("wraps a long title over the chart instead of cutting it, its subtitle under it", async () => {
    const title = "Front armour is more than twice as thick as the side armour and three times the rear";

    await drawn(spec({ title: { text: title, subtitle: ["Millimetres,", "by part"] } }));

    const heading = await page.evaluate(() => {
      const [first, second] = [...document.querySelectorAll<HTMLElement>("#out .markdown-chart-figure > div")];

      const lines = document.createRange();

      lines.selectNodeContents(first!);

      return {
        title: first!.textContent,
        wraps: lines.getClientRects().length > 1,
        cut: first!.scrollWidth > first!.clientWidth,
        weight: getComputedStyle(first!).fontWeight,
        subtitle: second!.textContent
      };
    });

    expect(heading).toEqual({ title, wraps: true, cut: false, weight: "600", subtitle: "Millimetres, by part" });
    // The plot keeps the column, however long the words over it are.
    expect((await seen()).width).toBe(380);
  }, 60_000);

  test("stands the names under its bars level where each fits, and turns them where one does not", async () => {
    await drawn(spec());
    expect(await names()).toEqual(ROWS.map(({ part }) => ({ words: part, turned: false })));

    const long = ["A rather long name of a first part", "Another long name of a second part", "A third"].map((part, at) => ({ part, mm: at + 1 }));

    await drawn(spec({ data: { values: long } }));
    expect((await names()).every((name) => name.turned)).toBe(true);
  }, 60_000);

  // How each entry of the legend stands: whether it is whole inside the chart, and its row.
  async function legend(series: string[]): Promise<{ inside: boolean; top: number }[]> {
    const values = series.map((name, at) => ({ part: "a", mm: at + 1, series: name }));

    await drawn(spec({ data: { values }, encoding: { ...BARS.encoding, color: { field: "series", type: "nominal" } } }));

    return page.evaluate(() => {
      const svg = document.querySelector("#out svg")!.getBoundingClientRect();

      return [...document.querySelectorAll("#out .role-legend-label text")].map((label) => {
        const box = label.getBoundingClientRect();

        return { inside: box.left >= svg.left && box.right <= svg.right + 0.5, top: Math.round(box.top) };
      });
    });
  }

  test("keeps a legend in one row where it fits, and breaks a wider one into columns, none of it cut", async () => {
    const short = await legend(["North", "South"]);
    const several = await legend(Array.from({ length: 6 }, (_, at) => `Series number ${at}`));
    const long = await legend(Array.from({ length: 3 }, (_, at) => `A series whose name runs far longer than the whole column is wide ${at}`));
    const rows = (entries: { top: number }[]) => new Set(entries.map((entry) => entry.top)).size;

    expect([short, several, long].map((entries) => [entries.length, rows(entries), entries.every((entry) => entry.inside)])).toEqual([
      [2, 1, true],
      [6, 3, true],
      [3, 3, true]
    ]);
  }, 60_000);

  test("writes its numbers with their thousands separated and its words at the layer's smallest size", async () => {
    const rows = ROWS.map((row) => ({ ...row, mm: row.mm * 100 }));

    await drawn(
      spec({
        data: { values: rows },
        mark: undefined,
        layer: [{ mark: "bar" }, { mark: { type: "text", dy: -8 }, encoding: { text: { field: "mm", type: "quantitative" } } }]
      })
    );

    const said = await page.evaluate(() => ({
      values: [...document.querySelectorAll("#out .mark-text.role-mark text")].map((text) => text.textContent),
      axis: [...document.querySelectorAll("#out .role-axis-label text")].map((text) => text.textContent),
      sizes: [...new Set([...document.querySelectorAll("#out svg text")].map((text) => getComputedStyle(text).fontSize))]
    }));

    expect(said.values).toEqual(["42,000", "24,000", "12,000"]);
    expect(said.axis).toContain("40,000");
    expect(said.sizes).toEqual(["14px"]);
  }, 60_000);

  test("is laid out again when its column's width changes, and once a hidden one is shown", async () => {
    await drawn(spec());

    for (const width of [260, 380]) {
      await page.evaluate((px) => (document.getElementById("out")!.style.width = `${px}px`), width);
      await page.waitForFunction((px) => document.querySelector("#out svg")!.getAttribute("width") === String(px), width);
    }

    await page.evaluate((html) => {
      const out = document.getElementById("out")!;

      out.style.display = "none";
      out.innerHTML = html;
    }, chartPlace(spec()));
    await draw(false);
    await page.evaluate(() => (document.getElementById("out")!.style.display = ""));
    await page.waitForFunction(() => document.querySelector("#out svg")!.getAttribute("width") === "380");
  }, 60_000);

  test("shrinks views set side by side to the column whole, so nothing moves sideways", async () => {
    const view = { mark: "bar", width: 300, encoding: BARS.encoding };
    const shown = await drawn(JSON.stringify({ data: BARS.data, hconcat: [view, view] }));

    expect(shown).toMatchObject({ drawn: "light", column: 380, width: 380, pageScrolls: false });
    expect(await page.evaluate(() => Number(document.querySelector("#out svg")!.getAttribute("width")))).toBeGreaterThan(600);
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

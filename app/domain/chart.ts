// A chart written into a text as a fenced block holding a Vega-Lite spec, drawn as the chart it
// describes.
//
// The host's renderer stands such a block as a place holding its source (`docs/boundary.md`,
// "Classes and keyframes"), as it does a diagram's: the source stays inside it as a code block, so a
// text whose chart cannot be drawn still says what it meant. Once the text is on the screen, the
// component that put it there hands its element here, and every place under it is drawn in the theme
// the page stands in; the place is marked with that theme, so a theme switch draws it again and a
// second call in the same theme does nothing.
//
// A chart draws the rows its own source carries and nothing from outside it: a spec naming an
// address stays code, and the drawing's loader refuses every load besides. A spec's expressions are
// evaluated by Vega's interpreter, so a page that forbids `eval` draws it too.
//
// Vega is megabytes and most texts carry no chart, so it is fetched the first time a place is drawn
// and never before.
//
// A chart of one view is laid out at its column's width, and drawn again when that width changes: a
// legend too wide for one row is broken into the columns the width holds, and the names under its
// bands stand level where each fits its band. Views set side by side or faceted keep the sizes of
// their cells and shrink to the column whole. A chart's title and subtitle stand over it as words of
// the page, which wrap where Vega's own would be cut.

import { seriesColours } from "./diagram";

import type { Result, VisualizationSpec } from "vega-embed";
import type { Config } from "vega-lite";

// The language a fenced block names to be a chart.
const LANGUAGE = "chart";

// The width a chart is laid out at where its place is not laid out, until it is.
const UNLAID_WIDTH = 320;

// The size of the words along a chart's axes and legend and on its marks, the layer's smallest.
const WORDS_PX = 14;

// What the axis beside the plot takes of a chart's width, which its legend starts after, and what a
// legend entry's symbol and gaps take beside its name.
const AXIS_PX = 64;
const LEGEND_SYMBOL_PX = 28;

// Numbers are written with their thousands separated, to the digits they have.
const NUMBERS = ",.12~g";

// What a spec says of its own look and of how it is drawn, which are the layer's to say.
const THEMED = ["$schema", "background", "config", "usermeta"];

// Whether a fenced block's language names a chart. The first word of the info string is the
// language, as markdown reads it.
export function isChart(language: string | undefined): boolean {
  return (language ?? "").trim().split(/\s+/)[0]?.toLowerCase() === LANGUAGE;
}

type Spec = Record<string, unknown>;

function isSpec(value: unknown): value is Spec {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Whether anything in a spec names an address. The rows a spec carries are its own, whatever their
// fields are named.
function reachesOut(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;

  return Object.entries(value).some(([key, one]) => key === "url" || (key !== "values" && key !== "datasets" && reachesOut(one)));
}

// The spec a source writes, or null where it is none that can be drawn.
function specOf(source: string): Spec | null {
  let written: unknown;

  try {
    written = JSON.parse(source);
  } catch {
    return null;
  }

  if (!isSpec(written) || reachesOut(written)) return null;

  for (const key of THEMED) delete written[key];

  return written;
}

// Whether a spec draws one view, the one kind that can be given a width.
function isOneView(spec: Spec): boolean {
  const encoding = isSpec(spec.encoding) ? spec.encoding : {};

  return ("mark" in spec || "layer" in spec) && !["row", "column", "facet"].some((channel) => channel in encoding);
}

// The words a spec writes as one part of its heading: a line, or several.
function words(value: unknown): string {
  return (Array.isArray(value) ? value : [value]).filter((one) => typeof one === "string").join(" ");
}

// Takes a spec's title and subtitle out of it.
function headingOf(spec: Spec): { title: string; subtitle: string } {
  const written = isSpec(spec.title) ? spec.title : { text: spec.title };

  delete spec.title;

  return { title: words(written.text), subtitle: words(written.subtitle) };
}

function sized(spec: Spec, width: number): Spec {
  const fitted: Spec = { ...spec, width, autosize: { type: "fit-x", contains: "padding" } };

  // A height taken from the figure would be nothing, since the figure is as high as its chart.
  if (fitted.height === "container") delete fitted.height;

  return fitted;
}

// How a chart's words are fitted to it: the columns its legend is broken into, with the width a name
// has in one, and whether the names under its bands stand level.
interface Fit {
  legend?: { columns: number; labelLimit: number };
  level: boolean;
}

// The house theme. Words and rules take the colour of the text the place stands in, so they read on
// any ground, and series take the hues a diagram's series take.
function houseTheme(dark: boolean, font: string, { legend, level }: Fit): Config {
  const ink = "currentColor";
  const series = [...seriesColours(dark)];
  const quiet = {
    labelColor: ink,
    labelFontSize: WORDS_PX,
    labelOpacity: 0.75,
    titleColor: ink,
    titleFontSize: WORDS_PX,
    titleFontWeight: 400 as const,
    titleOpacity: 0.75
  };

  return {
    background: "transparent",
    font,
    numberFormat: NUMBERS,
    mark: { color: series[0] },
    range: { category: series },
    axis: { ...quiet, domain: false, ticks: false, gridColor: ink, gridOpacity: 0.12, gridWidth: 1, labelPadding: 8 },
    ...(level ? { axisXDiscrete: { labelAngle: 0 } } : {}),
    legend: { ...quiet, orient: "top", ...legend },
    header: { labelColor: ink, titleColor: ink, titleFontWeight: 600 },
    title: { color: ink, subtitleColor: ink, fontWeight: 600 },
    view: { stroke: "transparent" },
    bar: { cornerRadiusEnd: 3 },
    line: { strokeWidth: 2 },
    rule: { color: ink },
    text: { color: ink, fontSize: WORDS_PX }
  };
}

// What a drawn chart's scale tells apart, with the step between two where it stands them apart.
interface Scale {
  domain(): unknown[];
  step?(): number;
}

// One of a drawn chart's scales, or null where it has none of that name.
function scaleOf(view: Result["view"], name: "x" | "color"): Scale | null {
  try {
    return view.scale(name);
  } catch {
    return null;
  }
}

// How a drawn chart of one view is to be fitted to the width it was drawn at.
function fitOf(view: Result["view"], font: string, width: number): Fit {
  const pen = document.createElement("canvas").getContext("2d")!;

  pen.font = `${WORDS_PX}px ${font}`;

  const wide = (name: unknown) => pen.measureText(String(name)).width;
  const foot = scaleOf(view, "x");
  const band = foot?.step === undefined ? null : foot.step() - 4;
  const fit: Fit = { level: band === null || foot!.domain().every((name) => wide(name) <= band) };
  const entries = scaleOf(view, "color")?.domain().map((name) => wide(name) + LEGEND_SYMBOL_PX) ?? [];
  const across = width - AXIS_PX;

  if (entries.reduce((sum, entry) => sum + entry, 0) > across) {
    const columns = Math.max(1, Math.floor(across / Math.max(...entries)));

    fit.legend = { columns, labelLimit: Math.floor(across / columns) - LEGEND_SYMBOL_PX };
  }

  return fit;
}

interface Vega {
  embed: typeof import("vega-embed").default;
  vega: typeof import("vega-embed").vega;
  expr: typeof import("vega-interpreter").expressionInterpreter;
}

let loading: Promise<Vega | null> | null = null;

// Vega, fetched once. A failed fetch is forgotten so the next chart asks again.
async function loadVega(): Promise<Vega | null> {
  loading ??= Promise.all([import("vega-embed"), import("vega-interpreter")]).then(
    ([embedding, interpreter]) => ({ embed: embedding.default, vega: embedding.vega, expr: interpreter.expressionInterpreter }),
    async () => {
      loading = null;

      return null;
    }
  );

  return loading;
}

// The chart of a spec drawn into the figure, or null where Vega refuses it. Much of what goes wrong
// while Vega lays a chart out is told to its logger and not thrown, so the logger is listened to.
async function rendered({ embed, vega, expr }: Vega, figure: HTMLElement, spec: Spec, theme: Config): Promise<Result | null> {
  let failed = false;
  const logger = vega.logger(vega.Error, undefined, () => {
    failed = true;
  });
  const refuse = async (): Promise<never> => {
    throw new Error("a chart loads nothing");
  };

  try {
    const result = await embed(figure, spec as unknown as VisualizationSpec, {
      mode: "vega-lite",
      renderer: "svg",
      actions: false,
      tooltip: false,
      defaultStyle: false,
      ast: true,
      expr,
      loader: { ...vega.loader(), load: refuse, sanitize: refuse },
      logger,
      config: theme
    });

    if (!failed) return result;

    result.finalize();

    return null;
  } catch {
    return null;
  }
}

// Charts are drawn one after another, so two draws never work on one place at once. A draw that
// fails in a way nobody caught leaves its place as its source and never holds up the ones queued
// after it.
let queue: Promise<void> = Promise.resolve();

function queued(work: () => Promise<void>): Promise<void> {
  queue = queue.then(work).catch(async () => undefined);

  return queue;
}

// What a drawn place holds on to until it is drawn again, with the width it was drawn at.
const drawings = new WeakMap<HTMLElement, { result: Result; watch: ResizeObserver | null; width: number }>();

function release(place: HTMLElement): void {
  const drawing = drawings.get(place);

  drawing?.watch?.disconnect();
  drawing?.result.finalize();
  drawings.delete(place);
}

function mode(dark: boolean): "light" | "dark" {
  return dark ? "dark" : "light";
}

// Draws a place again, in the theme it stands drawn in, once its width is no longer the one its chart
// was laid out at. A place that is not laid out has no width to draw at.
function follow(vega: Vega, place: HTMLElement, width: number): ResizeObserver {
  const watch = new ResizeObserver(() => {
    if (place.clientWidth === 0 || place.clientWidth === width) return;

    watch.disconnect();
    void queued(() => drawOne(vega, place, place.dataset.drawn === "dark"));
  });

  watch.observe(place);

  return watch;
}

interface Drawn {
  figure: HTMLElement;
  result: Result;
  oneView: boolean;
}

// The place's new figure for a spec, drawn aside, or null where it cannot be drawn.
async function figureOf(vega: Vega, spec: Spec, dark: boolean, font: string, width: number): Promise<Drawn | null> {
  const oneView = isOneView(spec);
  const { title, subtitle } = headingOf(spec);
  const across = width || UNLAID_WIDTH;
  const laidOut = oneView ? sized(spec, across) : spec;
  const figure = document.createElement("div");
  const drawing = document.createElement("div");

  figure.className = "markdown-chart-figure";

  for (const [name, said] of [["title", title], ["subtitle", subtitle]] as const) {
    if (said === "") continue;

    const line = figure.appendChild(document.createElement("div"));

    line.className = `markdown-chart-${name}`;
    line.textContent = said;
  }

  drawing.className = "markdown-chart-drawing";
  figure.append(drawing);

  const draw = (fit: Fit) => rendered(vega, drawing, laidOut, houseTheme(dark, font, fit));
  // Drawn once with level names and a legend in one row, and again where either does not fit.
  let result = await draw({ level: oneView });

  if (result !== null && oneView) {
    const fit = fitOf(result.view, font, across);

    if (!fit.level || fit.legend !== undefined) {
      result.finalize();
      result = await draw(fit);
    }
  }

  return result === null ? null : { figure, result, oneView };
}

async function drawOne(vega: Vega, place: HTMLElement, dark: boolean): Promise<void> {
  const width = place.clientWidth;

  if (!place.isConnected || (place.dataset.drawn === mode(dark) && drawings.get(place)?.width === width)) return;

  const source = place.querySelector(":scope > pre");
  const spec = specOf(source?.textContent ?? "");
  // The new figure is swapped in once drawn, so the one standing stays until then.
  const drawn = spec === null ? null : await figureOf(vega, spec, dark, getComputedStyle(place).fontFamily, width);
  const standing = place.querySelector(":scope > .markdown-chart-figure");

  release(place);

  if (source === null || drawn === null) {
    // A source that cannot be drawn stays the code it was written as.
    standing?.remove();
    delete place.dataset.drawn;
    place.dataset.failed = "";

    return;
  }

  if (standing === null) {
    source.after(drawn.figure);
  } else {
    standing.replaceWith(drawn.figure);
  }

  place.dataset.drawn = mode(dark);
  delete place.dataset.failed;
  drawings.set(place, { result: drawn.result, watch: drawn.oneView ? follow(vega, place, width) : null, width });
}

// Draws every chart place under the element in the theme given. Resolves once all of them are drawn
// or refused; a page with no Vega to be had leaves every place as its source.
export function drawCharts(root: HTMLElement, dark: boolean): Promise<void> {
  const places = [...root.querySelectorAll<HTMLElement>("div[data-chart]")].filter((place) => place.dataset.drawn !== mode(dark));

  if (places.length === 0) return queue;

  return queued(async () => {
    const vega = await loadVega();

    if (vega === null) return;

    // Vega measures words as it lays a chart out, so the page's own typeface has to be there first.
    await document.fonts?.ready;

    for (const place of places) {
      await drawOne(vega, place, dark);
    }
  });
}

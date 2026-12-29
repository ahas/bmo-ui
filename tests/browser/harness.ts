import { afterAll, beforeAll } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright-core";

import { BROWSER_HOOK_MS, touchReady } from "./touch";

import type { Browser, Page } from "playwright-core";

// A test file's harness page: built by `name-harness.config.ts` and served to any page of a real
// browser, which the file holds from its first test to its last.

export const ORIGIN = "http://page.test";

const ROOT = new URL("../../", import.meta.url).pathname;

interface Answer {
  contentType: string;
  body: string | Buffer;
}

export interface Harness {
  readonly browser: Browser;
  // Answers the page's requests; the caller opens the address it wants.
  serve: (page: Page) => Promise<void>;
}

// Called at a test file's top level. `answer` serves what the page asks for beyond itself, handed the
// page's own answer for a path that draws it too, and `args` starts the browser.
export function useHarness(name: string, answer?: (path: string, page: Answer) => Answer | undefined, args: string[] = []): Harness {
  let out = "";
  let script = "";
  // The components' own scoped sheets, where the build writes any beside the script.
  let sheet = "";
  let browser: Browser;

  beforeAll(async () => {
    if (!touchReady()) return;

    out = mkdtempSync(join(tmpdir(), `bmo-ui-${name}-`));

    // The test runner names its own environment, which the build would read as a mode of its own; the
    // page is built as a host's script is, for production.
    const built = Bun.spawnSync(["bun", "x", "vite", "build", "--config", `tests/browser/${name}-harness.config.ts`, "--outDir", out, "--logLevel", "error"], {
      cwd: ROOT,
      env: { ...process.env, NODE_ENV: "production", VITE_CONFIG_NATIVE_IGNORE_WARNING: "true" }
    });

    if (built.exitCode !== 0) throw new Error(`the harness build failed: ${built.stderr.toString()}`);

    script = await Bun.file(join(out, `${name}-harness.js`)).text();
    sheet = (await Promise.all(readdirSync(out).filter((file) => file.endsWith(".css")).map((file) => Bun.file(join(out, file)).text()))).join("\n");
    browser = await chromium.launch({ args });
  }, BROWSER_HOOK_MS);

  afterAll(async () => {
    await browser?.close();

    if (out !== "") rmSync(out, { recursive: true, force: true });
  });

  const document = (): Answer => ({
    contentType: "text/html; charset=utf-8",
    body: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${sheet === "" ? "" : '<link rel="stylesheet" href="/harness.css">'}<script src="/harness.js" defer></script></head><body><div id="page" style="isolation:isolate"></div></body></html>`
  });

  return {
    get browser() {
      return browser;
    },
    serve: async (page) => {
      await page.route(`${ORIGIN}/**`, (route) => {
        const path = new URL(route.request().url()).pathname;

        if (path === "/harness.js") return route.fulfill({ contentType: "text/javascript", body: script });
        if (path === "/harness.css") return route.fulfill({ contentType: "text/css", body: sheet });
        if (path === "/") return route.fulfill(document());

        return route.fulfill(answer?.(path, document()) ?? { status: 404, body: "" });
      });
    }
  };
}

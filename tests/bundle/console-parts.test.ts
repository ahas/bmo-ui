import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { build } from "vite";

import { declaredNames } from "../../bundle/console-parts.js";

// The names Nuxt declares, read for a bundle's build (`docs/boundary.md`, "The bundle build"), over declarations
// written as `nuxi prepare` writes them.

const folder = mkdtempSync(join(tmpdir(), "console-parts-"));

afterAll(() => rmSync(folder, { recursive: true, force: true }));

function app(name: string, screen: string): string {
  const root = join(folder, name);
  const files = {
    ".nuxt/imports.d.ts": [
      "export { ref, computed } from 'vue';",
      "export { navigateTo } from '#app/composables/router';",
      "export { useCookie } from '#app/composables/cookie';",
      "export { useThing } from '../app/composables/thing';",
      "export { useSeparate } from '../node_modules/separate/index';",
      "export type { Held } from '../node_modules/separate/types';"
    ].join("\n"),
    ".nuxt/components.d.ts": [
      `export const UButton: typeof import("../node_modules/@nuxt/ui/dist/runtime/components/Button.vue")['default']`,
      `export const SeparateThing: typeof import("../node_modules/separate/Thing.vue")['default']`
    ].join("\n"),
    "node_modules/nuxt/dist/app/index.js": "export { navigateTo } from './composables/router';",
    "app/pages/index.vue": screen,
    "entry.js": "export default 1;"
  };

  for (const [path, text] of Object.entries(files)) {
    const file = join(root, path);

    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }

  return root;
}

async function built(root: string): Promise<unknown> {
  return build({
    configFile: false,
    root,
    logLevel: "silent",
    plugins: [declaredNames({ root, folders: ["app"] }).sharedOnly],
    build: { write: false, lib: { entry: join(root, "entry.js"), formats: ["es"], fileName: () => "bundle.js" } }
  });
}

describe("the names Nuxt declares", () => {
  test("are each taken where a console shares them or the app holds them", () => {
    const root = app("taken", "<template><UButton /></template>");
    const { imports, components } = declaredNames({ root, folders: ["app"], imports: { definePageMeta: "/meta" } });

    expect(Object.fromEntries(imports)).toEqual({
      definePageMeta: "/meta",
      ref: "vue",
      computed: "vue",
      navigateTo: "nuxt/app",
      useThing: join(root, "app/composables/thing")
    });
    expect(Object.fromEntries(components)).toEqual({ UButton: "@nuxt/ui/components/Button.vue" });
  });

  test("fail the build where a screen uses one a console does not share", async () => {
    await expect(built(app("refused", "<template><SeparateThing /></template>"))).rejects.toThrow("uses what a console does not share: SeparateThing");
    await expect(built(app("kept", "<template><UButton /></template>"))).resolves.toBeDefined();
  });
});

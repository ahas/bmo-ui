import { fileURLToPath } from "node:url";

import ui from "@nuxt/ui/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

// A harness page built into one script, the way the layer's custom elements are built: Vue, the
// component library and what the page's own module imports, so a page with no app of the layer's
// draws them. The test hands the build an output folder.

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

// The layer's app configuration is written for Nuxt, which supplies the helper it is wrapped in.
(globalThis as { defineAppConfig?: (config: unknown) => unknown }).defineAppConfig = (config) => config;

const { default: appConfig } = (await import("../../app/app.config.ts")) as { default: { ui: Record<string, unknown> & { icons: Record<string, string> } } };

// The library's own marks, as the layer's app configuration names them.
export const MARKS = appConfig.ui.icons;

// The page `name-harness.ts`, carrying the icons listed and those the scanned files name, since it
// fetches nothing but its own script.
export function harnessConfig(name: string, icons: string[], scanned?: string[]) {
  return defineConfig({
    root: here("../.."),
    // The script runs in the browser alone: what Nuxt states of the side a file runs on is stated here.
    define: { "import.meta.client": "true", "import.meta.server": "false", "import.meta.dev": "false", "process.env.NODE_ENV": JSON.stringify("production") },
    plugins: [
      vue(),
      ui({
        router: false,
        colorMode: false,
        dts: false,
        ui: appConfig.ui,
        autoImport: { imports: ["vue"], dts: false },
        components: { dirs: [here("../../app/components")], dts: false },
        icon: { clientBundle: { icons, ...(scanned === undefined ? {} : { scan: { globInclude: scanned } }) } }
      })
    ],
    build: {
      emptyOutDir: true,
      lib: { entry: here(`./${name}-harness.ts`), formats: ["iife"], name: "Harness", fileName: () => `${name}-harness.js` }
    }
  });
}

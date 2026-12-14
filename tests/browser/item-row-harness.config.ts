import { fileURLToPath } from "node:url";

import ui from "@nuxt/ui/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

// The item row's harness page built into one script (`tests/browser/item-row.test.ts`): Vue, the component library,
// the row, its placeholder and the sheet they are drawn with. The test hands it an output folder.

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

// The layer's app configuration is written for Nuxt, which supplies the helper it is wrapped in.
(globalThis as { defineAppConfig?: (config: unknown) => unknown }).defineAppConfig = (config) => config;

const { default: appConfig } = (await import("../../app/app.config.ts")) as { default: { ui: Record<string, unknown> & { icons: Record<string, string> } } };

// The marks the harness page draws.
const HARNESS_ICONS = ["i-material-symbols-chevron-right", "i-material-symbols-close", "i-material-symbols-radio-button-unchecked"];

export default defineConfig({
  root: here("../.."),
  resolve: { alias: [{ find: /^.*\/pretendard-variable\/[^/]+\.woff2$/, replacement: here("./no-face.woff2") }] },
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
      // The icons travel in the script, since the page fetches nothing but it.
      icon: { clientBundle: { icons: [appConfig.ui.icons.loading!, ...HARNESS_ICONS] } }
    })
  ],
  build: {
    emptyOutDir: true,
    lib: { entry: here("./item-row-harness.ts"), formats: ["iife"], name: "ItemRowHarness", fileName: () => "item-row-harness.js" }
  }
});

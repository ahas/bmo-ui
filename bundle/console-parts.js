import { readdirSync, readFileSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { babelParse } from "vue/compiler-sfc";

import { isShared } from "./console-bundle.js";

// The parts a console bundle's build configuration is put together from (`docs/boundary.md`, "The bundle
// build"): its words, the finders of the components a screen writes by name, and the reading of the names
// Nuxt imports and registers by itself.

const LAYER_COMPONENTS = new Set(readdirSync(fileURLToPath(new URL("../app/components/", import.meta.url))).map((file) => basename(file, ".vue")));

/** The bundle's words, one file to a locale in `folder`, as one object keyed by the locale's code. */
export function readWords(folder) {
  const locales = readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .sort();

  return Object.fromEntries(locales.map((file) => [basename(file, ".json"), JSON.parse(readFileSync(join(folder, file), "utf8"))]));
}

/** The words written beside the module, as the service answers them. */
export function wordsAsset(words) {
  return {
    name: "bmo-ui-words",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "words.json", source: JSON.stringify(words) });
    }
  };
}

/** A component of the component library, written `U<Name>`, at its own path in the library. */
export function libraryComponent(name) {
  return /^U[A-Z]/.test(name) ? { name: "default", from: `@nuxt/ui/components/${name.slice(1)}.vue` } : undefined;
}

/** A component of the layer at its own path in the layer. */
export function layerComponent(name) {
  return LAYER_COMPONENTS.has(name) ? { name: "default", from: `bmo-ui/app/components/${name}.vue` } : undefined;
}

function statements(path, dts) {
  return babelParse(readFileSync(path, "utf8"), { sourceType: "module", plugins: dts ? [["typescript", { dts: true }]] : [] }).program.body;
}

function nameOf(node) {
  return node.type === "Identifier" ? node.name : node.value;
}

// Each name a file's export statements hand on from another module, with that module.
function reexports(path, dts) {
  return statements(path, dts)
    .filter((one) => one.type === "ExportNamedDeclaration" && one.exportKind !== "type" && one.source !== null && one.source !== undefined)
    .flatMap((one) =>
      one.specifiers.filter((specifier) => specifier.exportKind !== "type").map((specifier) => ({ name: nameOf(specifier.exported), from: one.source.value }))
    );
}

// The components Nuxt declares, each a constant typed as an import's default export.
function declaredComponents(path) {
  return statements(path, true).flatMap((statement) => {
    const declarations = statement.type === "ExportNamedDeclaration" ? (statement.declaration?.declarations ?? []) : [];

    return declarations.flatMap((one) => {
      const type = one.id.typeAnnotation?.typeAnnotation;

      const imported = type?.type === "TSIndexedAccessType" && type.objectType.type === "TSTypeQuery" ? type.objectType.exprName : undefined;

      if (imported?.type !== "TSImportType") return [];

      return [{ name: one.id.name, from: imported.argument.value }];
    });
  });
}

// The names `nuxt/app` exports, read off its entry.
function nuxtAppNames(packages) {
  return new Set(
    statements(join(packages, "nuxt", "dist", "app", "index.js"), false)
      .filter((one) => one.type === "ExportNamedDeclaration")
      .flatMap((one) => one.specifiers.map((specifier) => nameOf(specifier.exported)))
  );
}

function sources(folder) {
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && /\.(?:vue|ts)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
}

/**
 * The names `nuxi prepare` declared for the app at `root`, each with where the bundle takes it: a shared library's
 * own path or a file of the app's. `imports` holds the names the build answers itself. `sharedOnly` is the plugin
 * that fails the build where a file under `folders` names what a console does not share.
 */
export function declaredNames({ root, folders, imports: answered = {} }) {
  const generated = join(root, ".nuxt");
  const packages = join(root, "node_modules");
  let nuxtApp;

  // Where the module takes a name the declarations import from, or nothing where a console does not share it.
  function sourceOf(name, from) {
    if (isShared(from)) return from;

    if (from.startsWith("#app/")) {
      nuxtApp ??= nuxtAppNames(packages);

      return nuxtApp.has(name) ? "nuxt/app" : null;
    }

    const file = resolve(generated, from);
    const inPackages = relative(packages, file);

    if (!inPackages.startsWith("..")) {
      const library = inPackages.match(/^@nuxt\/ui\/dist\/runtime\/(.+)$/);

      if (library !== null) return `@nuxt/ui/${library[1]}`;

      return inPackages.startsWith("bmo-ui/") ? inPackages : null;
    }

    return relative(root, file).startsWith("..") ? null : file;
  }

  const imports = new Map(Object.entries(answered));
  const components = new Map();
  const unshared = [];

  // `$fetch` is the console's own fetcher, a global of the page.
  for (const { name, from } of reexports(join(generated, "imports.d.ts"), true)) {
    if (name === "$fetch" || imports.has(name)) continue;

    const source = sourceOf(name, from);

    if (source === null) unshared.push(name);
    else imports.set(name, source);
  }

  for (const { name, from } of declaredComponents(join(generated, "components.d.ts"))) {
    const source = sourceOf("default", from);

    if (source === null) unshared.push(name);
    else components.set(name, source);
  }

  const sharedOnly = {
    name: "bmo-ui-shared-only",
    buildStart() {
      const files = folders.flatMap((folder) => sources(resolve(root, folder))).map((file) => readFileSync(file, "utf8"));
      // A template names a component by its tag and a script a value by its name, so the text is searched for the word.
      const used = unshared.filter((name) => {
        const word = new RegExp(`(?<![\\w$.])${name.replace(/\$/g, "\\$")}(?![\\w$])`);

        return files.some((text) => word.test(text));
      });

      if (used.length > 0) this.error(`The screen uses what a console does not share: ${used.join(", ")}`);
    }
  };

  return { imports, components, sharedOnly };
}

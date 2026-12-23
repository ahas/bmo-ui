#!/usr/bin/env bun
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { kebabCase, pascalCase, splitByCase } from "scule";
import { babelParse, parse } from "vue/compiler-sfc";
import { z } from "zod";

import { blobsOf, offersOf, Refused } from "./release";

// What the layer's change removed that another repository still reads. Run in the layer's checkout, with
// `{since, consumers: [{name, checkout, commit}]}` on standard input: it compares what `since` and `HEAD`
// offer and reads each consumer at its commit. It ends 0 where nothing removed is read, 1 with one
// `<name>: <file>:<line> uses <module>#<export>` line for each use, and 2 where it could not tell.

const ASKED = z.object({
  since: z.string().min(1),
  consumers: z.array(z.object({ name: z.string().min(1), checkout: z.string().min(1), commit: z.string().min(1) }))
});

type Consumer = z.infer<typeof ASKED>["consumers"][number];

const SOURCES = ["vue", "ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"].map((ending) => `*.${ending}`);
const LAYER = "bmo-ui";
const COMPONENTS = `${LAYER}/app/components/`;
// Nuxt's own aliases, under which a component it registers is imported by name.
const REGISTRY = new Set(["#components", "#imports"]);
const WHOLE = "*";
const ELEMENT = 1;
const ATTRIBUTE = 6;

/** What the change took away: modules gone whole, names gone from modules that stand, and the components among them. */
interface Removed {
  modules: Map<string, string[]>;
  names: Map<string, string[]>;
  /** Each gone component's module, by the name Nuxt registers it under. */
  components: Map<string, string>;
}

/** One read of the layer in a consumer's file. */
interface Use {
  line: number;
  module: string;
  name: string;
}

/** A node of a syntax tree as the walkers read it, Babel's and Vue's alike. */
interface Node {
  type: unknown;
  [field: string]: unknown;
}

/** One import of a file: where it is written, what it names of the module, `*` standing for the module whole. */
interface Imported {
  source: string;
  names: { name: string; line: number }[];
  locals: string[];
}

function git(cwd: string, args: string[], stdin?: string, allowed: number[] = [0]): Uint8Array {
  const done = Bun.spawnSync(["git", ...args], {
    cwd,
    stdin: stdin === undefined ? "ignore" : new TextEncoder().encode(stdin),
    stdout: "pipe",
    stderr: "pipe"
  });

  if (!allowed.includes(done.exitCode)) throw new Refused(`\`git ${args[0]}\` failed in ${cwd}: ${done.stderr.toString().trim()}`);

  return done.stdout;
}

async function offersAt(layer: string, commit: string, scratch: string): Promise<Record<string, string[]>> {
  const tree = await mkdtemp(join(scratch, "tree-"));
  const archive = `${tree}.tar`;

  git(layer, ["archive", "--format=tar", `--output=${archive}`, commit, "--", "app", "shared"]);
  const unpacked = Bun.spawnSync(["tar", "-xf", archive, "-C", tree]);

  if (!unpacked.success) throw new Refused(`\`tar\` could not unpack ${commit}: ${unpacked.stderr.toString().trim()}`);

  return offersOf(tree);
}

/** The name Nuxt registers a component under: its folders, then its file, a word both end and begin with said once. */
function componentName(path: string): string {
  const parts = path.replace(/\.vue$/, "").split("/");
  const file = parts.pop() ?? "";
  const words = splitByCase(file);
  const folders = parts.flatMap((part) => splitByCase(part));
  const shared = [...folders.keys()].find((at) => folders.slice(at).every((word, index) => word.toLowerCase() === words[index]?.toLowerCase()));

  return pascalCase([...folders.slice(0, shared ?? folders.length), ...(file === "index" ? [] : words)]);
}

function removedBetween(before: Record<string, string[]>, after: Record<string, string[]>): Removed {
  const removed: Removed = { modules: new Map(), names: new Map(), components: new Map() };

  for (const [module, names] of Object.entries(before)) {
    const standing = after[module];

    if (standing === undefined) {
      removed.modules.set(module, names);
      if (module.startsWith(COMPONENTS)) removed.components.set(componentName(module.slice(COMPONENTS.length)), module);
      continue;
    }

    const gone = names.filter((name) => !standing.includes(name));

    if (gone.length > 0) removed.names.set(module, gone);
  }

  return removed;
}

function isNode(value: unknown): value is Node {
  return value !== null && typeof value === "object" && "type" in value;
}

function* nodesOf(value: unknown): Generator<Node> {
  if (Array.isArray(value)) {
    for (const one of value) yield* nodesOf(one);

    return;
  }

  if (!isNode(value)) return;

  yield value;

  for (const one of Object.values(value)) yield* nodesOf(one);
}

/** The text of an identifier or a string node, or nothing for any other. */
function textOf(node: unknown): string | null {
  if (!isNode(node)) return null;

  const text = node.type === "Identifier" ? node.name : node.type === "StringLiteral" ? node.value : null;

  return typeof text === "string" ? text : null;
}

function lineOf(node: Node): number {
  return (node.loc as { start: { line: number } }).start.line;
}

/** The import a statement or a call makes, or nothing where the node makes none. */
function importOf(node: Node): Imported | null {
  const line = node.loc === undefined || node.loc === null ? 0 : lineOf(node);
  const whole = [{ name: WHOLE, line }];

  if (node.type === "CallExpression" || node.type === "ImportExpression") {
    const dynamic = node.type === "ImportExpression" || (node.callee as Node).type === "Import";
    const source = dynamic ? textOf(node.type === "ImportExpression" ? node.source : (node.arguments as Node[])[0]) : null;

    return source === null ? null : { source, names: whole, locals: [] };
  }

  if (node.type !== "ImportDeclaration" && node.type !== "ExportNamedDeclaration" && node.type !== "ExportAllDeclaration") return null;

  const source = textOf(node.source);

  if (source === null) return null;
  if (node.type === "ExportAllDeclaration") return { source, names: whole, locals: [] };

  const specifiers = node.specifiers as Node[];
  const names = specifiers.map((one) => {
    const name =
      one.type === "ImportDefaultSpecifier" ? "default" : one.type === "ImportSpecifier" ? textOf(one.imported) : one.type === "ExportSpecifier" ? textOf(one.local) : WHOLE;

    return { name: name ?? WHOLE, line: lineOf(one) };
  });

  return {
    source,
    // An import with no specifier runs the module, which must then stand.
    names: names.length > 0 ? names : whole,
    locals: node.type === "ImportDeclaration" ? specifiers.flatMap((one) => textOf(one.local) ?? []) : []
  };
}

/** A script's syntax tree, its lines numbered as the file holding it numbers them. */
function scriptOf(code: string, language: string, path: string, startLine: number): Node {
  const plugins: NonNullable<Parameters<typeof babelParse>[1]>["plugins"] = [];

  if (/^[mc]?tsx?$/.test(language)) plugins.push(["typescript", { dts: path.endsWith(".d.ts") }]);
  if (language.endsWith("x")) plugins.push("jsx");

  try {
    return babelParse(code, { sourceType: "module", startLine, plugins }).program as unknown as Node;
  } catch (fault) {
    throw new Refused(`${path} does not parse: ${(fault as Error).message}`);
  }
}

/** A file's scripts, and its template's tree where it is a component. */
function parsed(path: string, source: string): { scripts: Node[]; template: unknown } {
  if (!path.endsWith(".vue")) return { scripts: [scriptOf(source, path.slice(path.lastIndexOf(".") + 1), path, 1)], template: null };

  const { descriptor, errors } = parse(source, { filename: path });

  if (errors.length > 0) throw new Refused(`${path} does not parse: ${errors.join("; ")}`);

  const scripts = [descriptor.script, descriptor.scriptSetup].flatMap((block) =>
    block === null ? [] : [scriptOf(block.content, block.lang ?? "js", path, block.loc.start.line)]
  );

  return { scripts, template: descriptor.template?.ast ?? null };
}

/** The first line of a file that writes a name as a word, or nothing where none does. */
function lineWriting(source: string, name: string): number | null {
  // A default export is read off a namespace as `.default`; the bare word also stands in every `export default`.
  const written = new RegExp(name === "default" ? "\\.default\\b" : `(?<![\\w$])${name.replaceAll("$", "\\$")}(?![\\w$])`);
  const at = source.split("\n").findIndex((line) => written.test(line));

  return at < 0 ? null : at + 1;
}

/** What one import reads of what was removed. */
function usesOfImport({ source: specifier, names }: Imported, source: string, removed: Removed): Use[] {
  const module = specifier.replace(/\.(ts|js)$/, "");

  if (removed.modules.has(module)) return names.map(({ name, line }) => ({ module, name, line }));

  const gone = removed.names.get(module);

  if (gone === undefined) return [];

  return names.flatMap(({ name, line }) => {
    if (name !== WHOLE) return gone.includes(name) ? [{ module, name, line }] : [];

    // The module taken whole reads a name only where the file writes it. A bare import binds nothing to read.
    return gone.flatMap((one) => {
      const at = lineWriting(source, one);

      return at === null ? [] : [{ module, name: one, line: at }];
    });
  });
}

/** The gone components a template writes by tag, the names the file binds itself left out. */
function usesOfTemplate(template: unknown, components: Map<string, string>): Use[] {
  return [...elementsOf(template)].flatMap((element) => {
    const fixed = (element.props as Node[]).find((one) => one.type === ATTRIBUTE && one.name === "is");
    const written = element.tag === "component" ? (fixed?.value as { content: string } | undefined)?.content : (element.tag as string);

    // A lowercase word with no hyphen is the platform's own element.
    if (written === undefined || (written === written.toLowerCase() && !written.includes("-"))) return [];

    const tag = written.replace(/^(Lazy(?=[A-Z])|lazy-)/, "");
    const name = pascalCase(tag);
    const module = [name, kebabCase(name)].includes(tag) ? components.get(name) : undefined;

    return module === undefined ? [] : [{ module, name: "default", line: lineOf(element) }];
  });
}

function* elementsOf(node: unknown): Generator<Node> {
  if (!isNode(node)) return;
  if (node.type === ELEMENT) yield node;

  for (const child of (node.children ?? []) as unknown[]) yield* elementsOf(child);
  for (const branch of (node.branches ?? []) as unknown[]) yield* elementsOf(branch);
}

/** Whether a file is a Nuxt configuration's that extends the layer. */
function extendsLayer(path: string, source: string): boolean {
  return [...nodesOf(scriptOf(source, path.slice(path.lastIndexOf(".") + 1), path, 1))].some(
    (node) => node.type === "ObjectProperty" && textOf(node.key) === "extends" && [...nodesOf(node.value)].some((one) => textOf(one) === LAYER)
  );
}

/** The files a consumer's commit holds, read at that commit. */
function contentsAt({ checkout, commit }: Consumer, paths: string[]): Map<string, string> {
  if (paths.length === 0) return new Map();

  const blobs = blobsOf(git(checkout, ["cat-file", "--batch"], `${paths.map((path) => `${commit}:${path}`).join("\n")}\n`));

  if (blobs.length !== paths.length) throw new Refused(`${checkout} did not answer every file asked of ${commit}`);

  return new Map(paths.map((path, at) => [path, blobs[at] as string]));
}

/**
 * The folders of the apps standing on the layer, and the names of the components each registers itself: a tag
 * or a `#components` name in such a folder is the layer's unless the app has its own of that name.
 */
function appsOf(consumer: Consumer): Map<string, Set<string>> {
  const tracked = git(consumer.checkout, ["ls-tree", "-r", "-z", "--name-only", consumer.commit])
    .toString()
    .split("\0")
    .filter((path) => path !== "");
  const configs = contentsAt(consumer, tracked.filter((path) => /(^|\/)nuxt\.config\.[mc]?[jt]s$/.test(path)));
  const folders = [...configs].filter(([path, source]) => extendsLayer(path, source)).map(([path]) => path.slice(0, path.lastIndexOf("/") + 1));

  return new Map(
    folders.map((folder) => [
      folder,
      new Set(
        tracked
          .filter((path) => path.startsWith(folder) && path.endsWith(".vue"))
          .flatMap((path) => /(?:^|\/)components\/(.+)$/.exec(path.slice(folder.length))?.[1] ?? [])
          .map(componentName)
      )
    ])
  );
}

/** The tracked files of a consumer's commit that could read something removed. */
function candidatesOf(consumer: Consumer, removed: Removed): string[] {
  const tags = [...removed.components.keys()].flatMap((name) =>
    [name, `Lazy${name}`, kebabCase(name), `lazy-${kebabCase(name)}`].map((tag) => `<${tag}`).concat(`is="${name}"`)
  );
  const patterns = [LAYER, ...(removed.components.size > 0 ? [...REGISTRY, ...tags] : [])];
  const found = git(
    consumer.checkout,
    ["grep", "-l", "-z", "-I", "-F", ...patterns.flatMap((pattern) => ["-e", pattern]), consumer.commit, "--", ...SOURCES],
    undefined,
    // git grep ends 1 where nothing matches.
    [0, 1]
  ).toString();

  return found.split("\0").flatMap((entry) => (entry === "" ? [] : [entry.slice(consumer.commit.length + 1)]));
}

function usesOfFile(source: string, path: string, removed: Removed, own: Set<string> | null): Use[] {
  const { scripts, template } = parsed(path, source);
  const imports = scripts.flatMap((script) => [...nodesOf(script)].flatMap((node) => importOf(node) ?? []));
  const uses = imports.flatMap((one) => usesOfImport(one, source, removed));

  if (own === null) return uses;

  const registered = new Map([...removed.components].filter(([name]) => !own.has(name)));
  const byName = imports
    .filter((one) => REGISTRY.has(one.source))
    .flatMap((one) =>
      one.names.flatMap(({ name, line }) => {
        const module = registered.get(name.replace(/^Lazy(?=[A-Z])/, ""));

        return module === undefined ? [] : [{ module, name: "default", line }];
      })
    );

  for (const bound of imports.flatMap((one) => one.locals)) registered.delete(bound);

  return [...uses, ...byName, ...usesOfTemplate(template, registered)];
}

function usesOf(consumer: Consumer, removed: Removed): string[] {
  const candidates = candidatesOf(consumer, removed);

  if (candidates.length === 0) return [];

  const apps = removed.components.size > 0 ? appsOf(consumer) : new Map<string, Set<string>>();
  const lines = [...contentsAt(consumer, candidates)].flatMap(([path, source]) => {
    const app = [...apps].filter(([folder]) => path.startsWith(folder)).sort(([left], [right]) => right.length - left.length)[0];

    return usesOfFile(source, path, removed, app?.[1] ?? null)
      .sort((left, right) => left.line - right.line)
      .map((use) => `${consumer.name}: ${path}:${use.line} uses ${use.module}#${use.name}`);
  });

  return [...new Set(lines)];
}

async function removedUses(layer: string, asked: z.infer<typeof ASKED>): Promise<string[]> {
  const scratch = await mkdtemp(join(tmpdir(), "bmo-ui-removed-"));

  try {
    const removed = removedBetween(await offersAt(layer, asked.since, scratch), await offersAt(layer, "HEAD", scratch));

    if (removed.modules.size === 0 && removed.names.size === 0) return [];

    return asked.consumers.flatMap((consumer) => usesOf(consumer, removed));
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  try {
    const lines = await removedUses(process.cwd(), ASKED.parse(await Bun.stdin.json()));

    process.stdout.write(lines.map((line) => `${line}\n`).join(""));
    process.exitCode = lines.length > 0 ? 1 : 0;
  } catch (fault) {
    // An uncaught fault would end 1, which says a use was found.
    process.stderr.write(`${fault instanceof Error ? fault.message : String(fault)}\n`);
    process.exitCode = 2;
  }
}

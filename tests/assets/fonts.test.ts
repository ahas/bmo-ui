import { describe, expect, test } from "bun:test";
import postcss from "postcss";
import valueParser from "postcss-value-parser";

import type { AtRule } from "postcss";

// The faces the layer's stylesheet declares and the files they name (`docs/design.md`, "Fonts"), read
// as the stylesheet ships.

const stylesheet = new URL("../../app/assets/css/main.css", import.meta.url);
const css = await Bun.file(stylesheet).text();
const sheet = postcss.parse(css);

// The stylesheet's own faces, Pretendard's among them, declared in the stylesheet itself so a host that copies the
// one file carries every face it names.
const faces: AtRule[] = [];
sheet.walkAtRules("font-face", (face) => {
  faces.push(face);
});

test("the stylesheet imports no sheet of its own by a relative path", () => {
  const relative: string[] = [];
  sheet.walkAtRules("import", (rule) => {
    if (rule.params.replace(/^['"]|['"]$/g, "").startsWith(".")) relative.push(rule.params);
  });
  expect(relative).toEqual([]);
});

// The files a face's source names.
function filesOf(face: AtRule): string[] {
  let source = "";
  face.walkDecls("src", (declaration) => {
    source = declaration.value;
  });

  const files: string[] = [];
  valueParser(source).walk((node) => {
    if (node.type === "function" && node.value === "url") {
      files.push(...node.nodes.map((inner) => inner.value));
    }
  });
  return files;
}

describe("the font files", () => {
  const files = faces.flatMap(filesOf);

  test("are the ones the faces name, one to a face, and they are here", async () => {
    expect(files).toHaveLength(faces.length);
    for (const file of files) {
      expect([file, await Bun.file(new URL(file, stylesheet)).exists()]).toEqual([file, true]);
    }
  });

  test("come from the layer and not from somewhere else on the web", () => {
    expect(files.filter((file) => !file.startsWith("../fonts/"))).toEqual([]);
    expect(css).not.toContain("://");
  });

  test("each have their typeface's licence beside them", async () => {
    for (const family of ["Pretendard", "CaskaydiaCove"]) {
      expect([family, await Bun.file(new URL(`../fonts/LICENSE-${family}.txt`, stylesheet)).exists()]).toEqual([family, true]);
    }
  });
});

import { describe, expect, test } from "bun:test";
import postcss from "postcss";

import type { Rule } from "postcss";

// The frame shield of the shared splitter handle (`docs/components.md`, "Parting two regions") is
// carried twice: the layer's stylesheet carries it whole for every splitter in the shared style,
// and the sheet the shared handle brings with itself carries it for a page drawing the handle
// without the layer's stylesheet. A harness page carries both copies at once, so no behavioural
// test sees the two drift apart; this file holds them to the same rules.

const stylesheet = new URL("../../app/assets/css/main.css", import.meta.url);
const handleSheet = new URL("../../app/assets/css/split-handle.css", import.meta.url);

// One rule as written: its selector and its declarations in order.
function ruleOf(rule: Rule): string {
  const declarations: string[] = [];
  rule.walkDecls((declaration) => {
    declarations.push(`${declaration.prop}: ${declaration.value}`);
  });
  return `${rule.selector} { ${declarations.join("; ")} }`;
}

// The shield's rules in one sheet, as written: every rule naming the mark the dragged handle sets
// on the page's root.
async function shieldRules(file: URL): Promise<string[]> {
  const sheet = postcss.parse(await Bun.file(file).text());
  const rules: string[] = [];
  sheet.walkRules((rule) => {
    if (rule.selector.includes("data-split-drag")) rules.push(ruleOf(rule));
  });
  return rules;
}

describe("the shield's two carriers", () => {
  test("the stylesheet and the handle's sheet carry one shield", async () => {
    const carried = await shieldRules(stylesheet);

    expect(carried.length).toBeGreaterThan(0);
    expect(carried).toEqual(await shieldRules(handleSheet));
  });
});
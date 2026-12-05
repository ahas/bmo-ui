import { describe, expect, test } from "bun:test";

import { standHeldTooltip } from "#shared/held-tooltip";

// The layer's tooltip stands in the library's under the library's name, wherever the install keeps the
// library, and nothing else the registry holds moves.
describe("the held tooltip in the component registry", () => {
  const HELD = "/layer/app/overrides/Tooltip.vue";

  test("points the library's tooltip at the layer's own, under every name the registry gives it", () => {
    const components = [
      { filePath: "/host/node_modules/@nuxt/ui/dist/runtime/components/Tooltip.vue" },
      { filePath: "/host/node_modules/.bun/@nuxt+ui@4.12.2/node_modules/@nuxt/ui/dist/runtime/components/Tooltip.vue" },
      { filePath: "C:\\host\\node_modules\\@nuxt\\ui\\dist\\runtime\\components\\Tooltip.vue" }
    ];

    standHeldTooltip(components, HELD);

    expect(components.map((component) => component.filePath)).toEqual([HELD, HELD, HELD]);
  });

  test("leaves every other component where it is, a tooltip of the host's own included", () => {
    const others = ["/host/node_modules/@nuxt/ui/dist/runtime/components/Button.vue", "/host/node_modules/@nuxt/ui/dist/runtime/components/TooltipArrow.vue", "/host/app/components/Tooltip.vue"];
    const components = others.map((filePath) => ({ filePath }));

    standHeldTooltip(components, HELD);

    expect(components.map((component) => component.filePath)).toEqual(others);
  });
});

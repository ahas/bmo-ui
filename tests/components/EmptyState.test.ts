import { describe, expect, test } from "bun:test";

// The one line an empty place says, read from the file that ships. Its shape is the whole rule — every
// screen of every host draws its empty place with it — and what that shape looks like on a screen is
// measured in a browser (`tests/browser/choice-sidebar.test.ts`).

const url = new URL("../../app/components/", import.meta.url);
const line = await Bun.file(new URL("EmptyState.vue", url)).text();

describe("an empty place's line", () => {
  test("fills its container so its words stand in the middle of it", () => {
    // The container's whole width, with room given back to anything standing beside it.
    expect(line).toContain("w-full");
    expect(line).toContain("min-w-0");
    expect(line).toContain("text-center");
  });

  test("is one quiet line", () => {
    expect(line).toContain("text-sm");
    expect(line).toContain("text-muted");
    // Nothing is cut: what would be cut is the reason the place is empty.
    expect(line).not.toContain("truncate");
    expect(line).not.toContain("line-clamp");
  });

  test("keeps no words of its own", () => {
    // The host hands the line, already read from its pack (`docs/wording.md`).
    expect(line).not.toContain("$t(");
    expect(line).not.toContain("useI18n");
    expect(line).toContain("text: string;");
  });

  test("names itself for the screen that draws it", () => {
    expect(line).toContain("data-empty-state");
  });
});

const sidebar = await Bun.file(new URL("ChoiceSidebar.vue", url)).text();
const select = await Bun.file(new URL("ChoiceSelect.vue", url)).text();

describe("every empty notice of the layer", () => {
  test("is drawn by the one line, never by a place of its own", () => {
    expect(sidebar).toContain("<EmptyState");
    expect(select).toContain("<EmptyState");
    // Neither keeps a quiet line of its own beside it.
    expect(sidebar).not.toMatch(/<p[^>]*data-choice-sidebar-empty/);
  });
});

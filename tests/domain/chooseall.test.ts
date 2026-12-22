import { describe, expect, test } from "bun:test";

import { chooseAllLabel, chooseAllPress, chooseAllState, chosenRuns } from "~/domain/chooseall";

import type { Translate } from "#shared/wording";

const wording: Translate = (key) => key;

describe("where the choice stands against the rows shown", () => {
  const keys = ["a", "b", "c"];

  test("is none with nothing chosen", () => {
    expect(chooseAllState(new Set(), keys)).toBe(false);
  });

  test("is some with part of them chosen", () => {
    expect(chooseAllState(new Set(["b"]), keys)).toBe("indeterminate");
  });

  test("is all only when every row shown is chosen", () => {
    expect(chooseAllState(new Set(keys), keys)).toBe(true);
    expect(chooseAllState(new Set(["a", "b"]), keys)).toBe("indeterminate");
  });

  // A page of a list chooses the page it is showing. What was chosen on a page since left behind
  // is still chosen, and says nothing about whether this page is whole.
  test("reads the rows shown and not the whole choice", () => {
    expect(chooseAllState(new Set([...keys, "d"]), keys)).toBe(true);
  });

  test("is none where there is nothing to choose", () => {
    expect(chooseAllState(new Set(), [])).toBe(false);
    expect(chooseAllState(new Set(["d"]), [])).toBe(false);
  });
});

describe("the chosen rows as boxes", () => {
  test("rows chosen one after another stand as one box, and a row left out parts them", () => {
    const keys = ["a", "b", "c", "d", "e"];

    expect(chosenRuns(keys, new Set(["a", "b", "d"]))).toEqual([["a", "b"], ["d"]]);
    expect(chosenRuns(keys, new Set(["e", "c", "d"]))).toEqual([["c", "d", "e"]]);
    expect(chosenRuns(keys, new Set())).toEqual([]);
  });
});

describe("what a press means", () => {
  test("chooses all from none and from some", () => {
    expect(chooseAllPress(false)).toBe(true);
    expect(chooseAllPress("indeterminate")).toBe(true);
  });

  test("gives the whole choice up from all", () => {
    expect(chooseAllPress(true)).toBe(false);
  });

  test("is what the control is called", () => {
    expect(chooseAllLabel(wording, false)).toBe(wording("common.action.choose_all"));
    expect(chooseAllLabel(wording, "indeterminate")).toBe(wording("common.action.choose_all"));
    expect(chooseAllLabel(wording, true)).toBe(wording("common.action.choose_none"));
  });
});

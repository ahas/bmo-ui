import { describe, expect, test } from "bun:test";

import { SEARCH_FOLDS_UNDER_PX, searchFolds } from "~/domain/search-fold";

describe("whether a search folds to a button", () => {
  test("is read off the room its place has, on both sides of the threshold", () => {
    expect(SEARCH_FOLDS_UNDER_PX).toBe(240);
    expect(searchFolds(239)).toBe(true);
    expect(searchFolds(240)).toBe(false);
  });

  test("leaves the box standing while the room is still unmeasured", () => {
    expect(searchFolds(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

import { describe, expect, test } from "bun:test";

import { DEFAULT_SCHEME, SCHEME_COOKIE } from "#shared/screen-mode";

// The screen mode's own promises: dark where no choice was made, and the cookie the mode is kept in.

describe("the screen mode", () => {
  test("is dark for a reader who never chose one", () => {
    expect(DEFAULT_SCHEME).toBe("dark");
  });

  test("is kept in the colour mode's own cookie", () => {
    expect(SCHEME_COOKIE).toBe("nuxt-color-mode");
  });
});

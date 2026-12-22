import { describe, expect, test } from "bun:test";

import { visibleFrame } from "~/domain/screen";

// How much of the window is on the screen. A phone lays its keyboard over the page rather than
// cutting it out, so the window keeps the height it always had while its bottom has gone behind
// the keys — and the box at the foot of a full-height layout is under the keyboard opened to type
// in it. What the browser will say about that is on the visual viewport, and these are the
// readings that have to be told apart: something covering the window, the page pushed up to keep
// the focused box in sight, a screen magnified by two fingers, and a window with nothing over it
// at all.

describe("how much of the window is on the screen", () => {
  test("is nothing to say where the browser has no visual viewport to ask", () => {
    expect(visibleFrame(null)).toBeNull();
  });

  test("is nothing to say where the whole window is visible", () => {
    expect(visibleFrame({ windowHeight: 851, height: 851, offsetTop: 0, scale: 1 })).toBeNull();
  });

  test("is nothing to say for a pixel of rounding, which is not something covering the screen", () => {
    expect(visibleFrame({ windowHeight: 851, height: 850.4, offsetTop: 0, scale: 1 })).toBeNull();
  });

  test("is the visible height where a keyboard has taken the bottom of the window", () => {
    expect(visibleFrame({ windowHeight: 851, height: 531, offsetTop: 0, scale: 1 })).toEqual({ top: 0, height: 531 });
  });

  test("carries the offset where the browser pushed its page up to show the box being typed in", () => {
    expect(visibleFrame({ windowHeight: 851, height: 531, offsetTop: 120, scale: 1 })).toEqual({ top: 120, height: 531 });
  });

  test("is said in whole pixels, since it is written into a length", () => {
    expect(visibleFrame({ windowHeight: 851, height: 530.6, offsetTop: 119.7, scale: 1 })).toEqual({ top: 120, height: 531 });
  });

  test("is nothing to say while two fingers are magnifying the page", () => {
    // The visible part is small because the reader asked for it to be, and standing the whole page
    // inside it would take away the rest of what they zoomed in on.
    expect(visibleFrame({ windowHeight: 851, height: 300, offsetTop: 40, scale: 2.4 })).toBeNull();
  });

  test("says so again once the keyboard is down, rather than leaving the smaller number standing", () => {
    expect(visibleFrame({ windowHeight: 851, height: 851, offsetTop: 0, scale: 1 })).toBeNull();
  });
});

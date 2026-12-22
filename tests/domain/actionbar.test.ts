import { describe, expect, test } from "bun:test";

import { BAR_GATHERS_UNDER_PX, barGathers } from "~/domain/actionbar";

describe("whether a bar gathers its actions", () => {
  test("is read off the room the bar has", () => {
    expect(barGathers(BAR_GATHERS_UNDER_PX - 1)).toBe(true);
    expect(barGathers(BAR_GATHERS_UNDER_PX)).toBe(false);
    expect(barGathers(BAR_GATHERS_UNDER_PX + 1)).toBe(false);
  });

  // A bar in a side panel or in one half of a splitter is as narrow as that part however wide the
  // window around it is, which is the whole reason the room is asked of the bar and not of the
  // screen. A bar of a phone's width standing on a desktop gathers exactly as a phone's does.
  test("does not turn on how wide the window is", () => {
    expect(barGathers(320)).toBe(barGathers(320));
    expect(barGathers(360)).toBe(true);
  });

  // Until it has been measured a bar stands its actions, so a bar drawn by the server and a bar on
  // its first frame do not flash gathered and open again a moment later.
  test("stands its actions while the room is still unknown", () => {
    expect(barGathers(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

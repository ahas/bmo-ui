import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { effectScope, nextTick, onScopeDispose, ref, watch } from "vue";

import { closeLayer, handlePop, holdHistory, layerCount, listenForBack, openLayer, stepsLanded, useBackClose } from "~/domain/layers";

import type { LayerHistory } from "~/domain/layers";

// The back gesture is read against a history of this test's own: the entries it holds, where it
// stands among them, and what arrives when a press takes it back one. A press in a browser lands
// in the same handler, so what is exercised here is the whole of the rule.

interface Browser extends LayerHistory {
  entries: { state: unknown; href: string }[];
  at: number;
  // A press of the back button, as the browser answers it.
  press: () => void;
  // A link followed, which is the router pushing an address of its own.
  follow: (href: string) => void;
  // A press of the forward button, for what is left standing in front after a close.
  forward: () => void;
}

function browser(start = "https://example.test/page/1"): Browser {
  const stand: Browser = {
    entries: [{ state: { position: 0 }, href: start }],
    at: 0,
    pushState(state) {
      stand.entries.splice(stand.at + 1);
      stand.entries.push({ state, href: stand.href });
      stand.at += 1;
    },
    back() {
      stand.press();
    },
    press() {
      if (stand.at === 0) {
        return;
      }

      stand.at -= 1;
      handlePop(stand.entries[stand.at]?.state);
    },
    forward() {
      if (stand.at >= stand.entries.length - 1) {
        return;
      }

      stand.at += 1;
      handlePop(stand.entries[stand.at]?.state);
    },
    follow(href) {
      stand.entries.splice(stand.at + 1);
      stand.entries.push({ state: { position: stand.at + 1 }, href });
      stand.at += 1;
    },
    get state() {
      return stand.entries[stand.at]?.state;
    },
    get href() {
      return stand.entries[stand.at]?.href as string;
    }
  };

  holdHistory(stand);

  return stand;
}

afterEach(() => holdHistory(null));

describe("a layer standing over the screen", () => {
  test("puts an entry of the app's own in front of the page", () => {
    const now = browser();

    openLayer(() => undefined);

    expect(now.entries).toHaveLength(2);
    expect(now.href).toBe("https://example.test/page/1");
    expect(layerCount()).toBe(1);
  });

  test("is closed by the back gesture, and the page is not left", () => {
    const now = browser();
    let open = true;

    openLayer(() => (open = false));
    now.press();

    expect(open).toBe(false);
    expect(layerCount()).toBe(0);
    // Back at the page's own entry: the press closed the layer and moved nothing else.
    expect(now.at).toBe(0);
    expect(now.href).toBe("https://example.test/page/1");
  });

  test("takes its entry back when it is closed some other way, so nothing is left to press through", () => {
    const now = browser();
    const id = openLayer(() => undefined);

    closeLayer(id);

    expect(layerCount()).toBe(0);
    // Back at the page's own entry. The entry itself stands on as the one in front, which is
    // what a browser does with anything gone back from.
    expect(now.at).toBe(0);
  });

  test("and going forward onto that entry lands back on the page rather than on nothing", () => {
    const now = browser();
    const id = openLayer(() => undefined);

    closeLayer(id);
    now.forward();

    expect(now.at).toBe(0);
    expect(now.href).toBe("https://example.test/page/1");
    expect(layerCount()).toBe(0);
  });

  test("and a press after that is the reader's own, which this rule does not touch", () => {
    const now = browser();
    const id = openLayer(() => undefined);

    closeLayer(id);
    now.press();

    // Nothing of this app's stands in the way; the browser leaves the page on its own.
    expect(layerCount()).toBe(0);
    expect(now.at).toBe(0);
  });
});

describe("two layers standing at once", () => {
  test("come off one press apiece, the top one first", () => {
    const now = browser();
    const closed: string[] = [];

    openLayer(() => closed.push("sheet"));
    openLayer(() => closed.push("dialog"));

    expect(now.entries).toHaveLength(3);

    now.press();
    expect(closed).toEqual(["dialog"]);
    expect(layerCount()).toBe(1);

    now.press();
    expect(closed).toEqual(["dialog", "sheet"]);
    expect(layerCount()).toBe(0);
    expect(now.at).toBe(0);
  });
});

describe("a layer left behind by a navigation", () => {
  test("does not drag the reader back off the page they asked for", () => {
    const now = browser();
    const id = openLayer(() => undefined);

    // A link inside the drawer: the router pushes the new address, and the drawer goes with the
    // screen it was standing on.
    now.follow("https://example.test/page/2");
    closeLayer(id);

    expect(now.href).toBe("https://example.test/page/2");
    expect(now.at).toBe(2);
  });

  test("and its entry is stepped over on the way back rather than standing as a place", () => {
    const now = browser();
    const id = openLayer(() => undefined);

    now.follow("https://example.test/page/2");
    closeLayer(id);

    // One press from the page that was navigated to: the entry left behind holds the first
    // page's address, and the press goes on past it to that page's own entry.
    now.press();

    expect(now.at).toBe(0);
    expect(now.href).toBe("https://example.test/page/1");
  });
});

describe("a jump that is a step of its own", () => {
  // Going to where a name is declared is not something standing over the screen: it is another
  // place, so its entry carries no mark of this module's and a press goes back to where the reader
  // was rather than over it.
  test("is a place of the reader's own, and a press goes back to what they were reading", () => {
    const now = browser("https://example.test/code?path=a.ts&line=10");

    now.follow("https://example.test/code?path=b.ts&line=42");
    now.press();

    expect(layerCount()).toBe(0);
    expect(now.at).toBe(0);
    expect(now.href).toBe("https://example.test/code?path=a.ts&line=10");
  });

  test("and one made from a list standing over the screen leaves that list's step behind, not in the way", () => {
    const now = browser("https://example.test/code?path=a.ts&line=10");
    const id = openLayer(() => undefined);

    // The list is let go only once the router is done, so its entry stays where the navigation
    // left it; the press steps over it to the place the reader jumped from.
    now.follow("https://example.test/code?path=b.ts&line=42");
    closeLayer(id);
    now.press();

    expect(layerCount()).toBe(0);
    expect(now.href).toBe("https://example.test/code?path=a.ts&line=10");
  });
});

describe("a step back taken by a close", () => {
  // A browser lands a step back a moment after it is asked for. This one holds each step until
  // the test lands it, which is the moment a navigation begun just after the close falls into.
  function lagging(): Browser & { land: () => void } {
    const now = browser() as Browser & { land: () => void };
    let asked = 0;

    now.back = () => {
      asked += 1;
    };
    now.land = () => {
      for (; asked > 0; asked -= 1) {
        now.at -= 1;
        handlePop(now.entries[now.at]?.state);
      }
    };

    return now;
  }

  test("holds a navigation until it has landed, so the move is not cancelled by it", async () => {
    const now = lagging();
    let went = false;

    closeLayer(openLayer(() => undefined));

    const waiting = stepsLanded().then(() => {
      went = true;
    });

    await Promise.resolve();
    expect(went).toBe(false);

    now.land();
    await waiting;

    expect(went).toBe(true);
  });

  test("and holds nothing when no step is on its way", async () => {
    browser();

    let went = false;

    await stepsLanded().then(() => {
      went = true;
    });

    expect(went).toBe(true);
  });
});

describe("one press that closes two layers", () => {
  // A browser that takes one step at a time: a step asked for while another is on its way is dropped, as some
  // browsers drop it.
  function oneAtATime(): Browser & { land: () => void; asked: () => number; dropped: () => number } {
    const now = browser() as Browser & { land: () => void; asked: () => number; dropped: () => number };
    let pending = false;
    let asked = 0;
    let dropped = 0;

    now.back = () => {
      asked += 1;

      if (pending) {
        dropped += 1;

        return;
      }

      pending = true;
    };
    now.land = () => {
      while (pending) {
        pending = false;
        now.at -= 1;
        handlePop(now.entries[now.at]?.state);
      }
    };
    now.asked = () => asked;
    now.dropped = () => dropped;

    return now;
  }

  test("takes its steps back one at a time, so none is dropped and both entries go", () => {
    const now = oneAtATime();
    const sheet = openLayer(() => undefined);
    const dialog = openLayer(() => undefined);

    expect(now.at).toBe(2);

    closeLayer(dialog);
    closeLayer(sheet);

    // One step is on its way; the second waits for it.
    expect(now.asked()).toBe(1);

    now.land();

    expect(now.asked()).toBe(2);
    expect(now.dropped()).toBe(0);
    expect(now.at).toBe(0);
    expect(layerCount()).toBe(0);
  });

  test("and a layer opened after it has an entry of its own, which the reader's press closes", () => {
    const now = oneAtATime();
    let open = true;

    closeLayer(openLayer(() => undefined));

    const sheet = openLayer(() => undefined);
    const dialog = openLayer(() => undefined);

    now.land();
    closeLayer(dialog);
    closeLayer(sheet);
    now.land();

    expect(now.at).toBe(0);

    openLayer(() => (open = false));

    expect(now.at).toBe(1);

    now.back = () => now.press();
    now.press();

    expect(open).toBe(false);
    expect(now.at).toBe(0);
    expect(now.href).toBe("https://example.test/page/1");
  });
});

describe("a layer opened in the press that closed another", () => {
  // A menu's choice that opens a dialog: the menu's step back is still on its way when the dialog
  // opens, and the dialog's entry must not be the one that step takes away.
  test("waits for the step back to land before its entry goes in", () => {
    const now = browser();
    let asked = 0;

    now.back = () => {
      asked += 1;
    };

    closeLayer(openLayer(() => undefined));
    openLayer(() => undefined);

    // The step is asked for; nothing is pushed over the entry it is about to take.
    expect(asked).toBe(1);
    expect(now.entries).toHaveLength(2);

    now.at -= 1;
    handlePop(now.entries[now.at]?.state);

    expect(now.at).toBe(1);
    expect(now.entries).toHaveLength(2);
    expect(layerCount()).toBe(1);
  });

  test("and one press then closes the dialog and leaves the page standing", () => {
    const now = browser();
    let asked = 0;
    let open = true;

    now.back = () => {
      asked += 1;
    };

    closeLayer(openLayer(() => undefined));
    openLayer(() => (open = false));
    now.at -= 1;
    handlePop(now.entries[now.at]?.state);
    now.back = () => now.press();
    now.press();

    expect(open).toBe(false);
    expect(now.at).toBe(0);
    expect(now.href).toBe("https://example.test/page/1");
  });
});

describe("an entry whose layer no longer stands", () => {
  test("is stepped over when a press reaches it under a layer closed above it", () => {
    const now = browser();
    const closed: string[] = [];
    const menu = openLayer(() => closed.push("menu"));

    openLayer(() => closed.push("dialog"));
    // The menu goes while the dialog stands over it, so its entry is buried rather than taken back.
    closeLayer(menu);
    now.press();

    // One press closes the dialog and goes on past the menu's entry to the page's own.
    expect(closed).toEqual(["dialog"]);
    expect(now.at).toBe(0);
    expect(layerCount()).toBe(0);
  });

  test("is stepped over when it is one written before the page was loaded again", () => {
    const now = browser();

    now.entries.push({ state: { bmoLayer: "earlier:1" }, href: now.href });
    now.at = 1;
    openLayer(() => undefined);
    now.press();
    now.press();

    // The second press lands on the old entry, whose number belongs to another load, and goes past it.
    expect(now.at).toBe(0);
  });
});

describe("a press with nothing standing", () => {
  test("closes nothing and is left to the browser", () => {
    const now = browser();

    now.press();

    expect(layerCount()).toBe(0);
    expect(now.at).toBe(0);
  });
});

// A host with no pages stands on the framework's small router, which has no history of its own.
describe("a layer closed in a host whose router keeps no history", () => {
  test("takes its entry back through the browser itself", () => {
    const steps: string[] = [];
    const back = window.history.back.bind(window.history);

    Object.assign(globalThis, { useRouter: () => ({ options: {}, beforeEach: () => undefined }) });
    window.history.back = () => void steps.push("back");

    try {
      listenForBack();

      const id = openLayer(() => undefined);

      closeLayer(id);

      expect(steps).toEqual(["back"]);
    } finally {
      window.history.back = back;
    }
  });
});

// A history that names its entries, as the Navigation API does. A step a frame inside the page made
// shares its entry's name and state, and a press that only undoes it says nothing to the page.
interface Named extends Browser {
  entries: { state: unknown; href: string; key: string }[];
  // A link followed inside a frame of the page.
  frame: () => void;
  // Runs what waits for the screens to settle.
  settle: () => void;
}

function named(start = "https://example.test/page/1"): Named {
  let made = 0;
  let waiting: Array<() => void> = [];
  const nextKey = (): string => `k${(made += 1)}`;
  const move = (to: number): void => {
    const from = stand.entries[stand.at];

    stand.at = to;

    const entry = stand.entries[to];

    if (entry !== undefined && entry.key !== from?.key) {
      handlePop(entry.state);
    }
  };
  const add = (entry: Named["entries"][number]): void => {
    stand.entries.splice(stand.at + 1);
    stand.entries.push(entry);
    stand.at += 1;
  };
  const stand: Named = {
    entries: [{ state: { position: 0 }, href: start, key: nextKey() }],
    at: 0,
    pushState: (state) => add({ state, href: stand.href, key: nextKey() }),
    follow: (href) => add({ state: { position: stand.at + 1 }, href, key: nextKey() }),
    frame: () => add({ ...(stand.entries[stand.at] as Named["entries"][number]) }),
    press() {
      if (stand.at > 0) move(stand.at - 1);
    },
    forward() {
      if (stand.at < stand.entries.length - 1) move(stand.at + 1);
    },
    back: () => stand.press(),
    keys: () => [...new Set(stand.entries.map((entry) => entry.key))],
    traverse: (key) => move(stand.entries.findLastIndex((entry, index) => index < stand.at && entry.key === key)),
    replace(href) {
      (stand.entries[stand.at] as Named["entries"][number]).href = href;
    },
    settled: (then) => void waiting.push(then),
    settle() {
      const due = waiting;

      waiting = [];
      due.forEach((then) => then());
    },
    get key() {
      return stand.entries[stand.at]?.key;
    },
    get state() {
      return stand.entries[stand.at]?.state;
    },
    get href() {
      return stand.entries[stand.at]?.href as string;
    }
  };

  holdHistory(stand);

  return stand;
}

// A browser lands a step a moment after it is asked for: this holds each until the test lands it.
function lagged(now: Named): () => void {
  const traverse = now.traverse as (key: string) => void;
  let due: string | null = null;

  now.traverse = (key) => (due = key);

  return () => {
    while (due !== null) {
      const key: string = due;

      due = null;
      traverse(key);
    }
  };
}

describe("a frame's steps over a layer", () => {
  test("are gone past in the one step that closes it, so no later press lands on nothing", () => {
    const now = named();

    now.follow("https://example.test/page/2");

    const id = openLayer(() => undefined);

    now.frame();
    closeLayer(id);

    expect(now.href).toBe("https://example.test/page/2");
    expect(now.at).toBe(1);
  });
});

describe("a layer beside the page", () => {
  const panel = (asked = true) => ({ beside: "panel", asked: ref(asked), renew: ref("one") });

  test("has an entry only where the reader asked for what it shows", () => {
    const now = named();

    openLayer(() => undefined, panel(false));

    expect(now.entries).toHaveLength(1);
    expect(layerCount()).toBe(0);
  });

  test("goes on with the entry of its name the history stands at, as after a reload", () => {
    const now = named();
    let open = true;

    now.pushState({ bmoLayer: "beside:panel" }, "");
    openLayer(() => (open = false), panel(false));

    expect(now.entries).toHaveLength(2);

    now.press();

    expect(open).toBe(false);
    expect(now.at).toBe(0);
  });

  test("is left standing by a press that only goes back above its entry", () => {
    const now = named();
    let open = true;

    openLayer(() => (open = false), panel());
    now.follow("https://example.test/page/1?tab=2");
    now.press();

    expect(open).toBe(true);
    expect(now.at).toBe(1);

    now.press();

    expect(open).toBe(false);
    expect(now.at).toBe(0);
  });

  test("is closed after what floats over it", () => {
    const now = named();
    const closed: string[] = [];

    openLayer(() => closed.push("panel"), panel());
    openLayer(() => closed.push("menu"));
    now.press();

    expect(closed).toEqual(["menu"]);

    now.press();

    expect(closed).toEqual(["menu", "panel"]);
    expect(now.at).toBe(0);
  });

  test("closed by its own control takes its entry back and keeps the address the page moved to", () => {
    const now = named();
    const id = openLayer(() => undefined, panel());

    now.replace?.("https://example.test/page/1?tab=2");
    closeLayer(id);

    expect(now.at).toBe(0);
    expect(now.href).toBe("https://example.test/page/1?tab=2");
  });

  test("keeps that address where another layer goes with it, one step after the other", () => {
    const now = named();
    const sheet = openLayer(() => undefined);
    const id = openLayer(() => undefined, panel());
    const land = lagged(now);

    now.replace?.("https://example.test/page/1?tab=2");
    closeLayer(id);
    closeLayer(sheet);
    land();

    expect(now.at).toBe(0);
    expect(now.href).toBe("https://example.test/page/1?tab=2");
  });

  test("leaves its entry where the reader moved above it, though a menu is taken back in the same press", () => {
    const now = named();
    const id = openLayer(() => undefined, panel());

    now.follow("https://example.test/page/1?tab=2");

    const menu = openLayer(() => undefined);
    const land = lagged(now);

    closeLayer(menu);
    closeLayer(id);
    land();
    now.settle();

    expect(now.href).toBe("https://example.test/page/1?tab=2");
    expect(now.at).toBe(2);
  });

  test("leaves a left-behind entry only once the screens have settled without claiming it", () => {
    const now = named();
    const id = openLayer(() => undefined, panel());

    closeLayer(id);
    now.forward();

    expect(now.at).toBe(1);

    now.settle();

    expect(now.at).toBe(0);
  });

  test("and stays on that entry where its layer stands again first, also after a step of the module's own", () => {
    const now = named();

    now.pushState({ bmoLayer: "beside:panel" }, "");
    // A sheet over that entry, closed by its own control, steps back onto it.
    closeLayer(openLayer(() => undefined));
    openLayer(() => undefined, panel(false));
    now.settle();

    expect(now.at).toBe(1);
    expect(layerCount()).toBe(1);
  });

  test("goes past a left-behind entry it stepped back onto", () => {
    const now = named();

    now.pushState({ bmoLayer: "beside:panel" }, "");
    closeLayer(openLayer(() => undefined));
    now.settle();

    expect(now.at).toBe(0);
  });

  test("is closed by a press in a history that names no entries", () => {
    const now = browser();
    let open = true;

    openLayer(() => (open = false), panel());
    now.press();

    expect(open).toBe(false);
    expect(now.at).toBe(0);
  });
});

describe("a screen's layer beside the page", () => {
  Object.assign(globalThis, { watch, onScopeDispose, nextTick, useRouter: () => ({ options: {}, beforeEach: () => undefined }) });

  // The screen's own reading of what it has open beside the page.
  function screen() {
    const open = ref(false);
    const asked = ref(false);
    const renew = ref("one");
    const scope = effectScope();

    scope.run(() => useBackClose(open, undefined, { beside: "panel", asked, renew }));

    return { open, asked, renew, stop: () => scope.stop() };
  }

  async function shown(panel: ReturnType<typeof screen>): Promise<void> {
    panel.asked.value = true;
    panel.open.value = true;
    await nextTick();
  }

  test("pushes its entry anew when it shows something else, leaving behind what the last one made", async () => {
    const now = named();
    const panel = screen();

    await shown(panel);
    now.frame();
    panel.renew.value = "two";
    await nextTick();

    expect(now.at).toBe(1);

    now.press();
    await nextTick();

    expect(panel.open.value).toBe(false);
    expect(now.at).toBe(0);
    panel.stop();
  });

  test("keeps a move made above its entry when it shows something else as a menu closes", async () => {
    const now = named();
    const panel = screen();

    await shown(panel);
    now.follow("https://example.test/page/1?tab=2");

    const menu = openLayer(() => undefined);
    const land = lagged(now);

    closeLayer(menu);
    panel.renew.value = "two";
    await nextTick();
    land();

    expect(now.entries.map((entry) => entry.href)).toEqual([
      "https://example.test/page/1",
      "https://example.test/page/1",
      "https://example.test/page/1?tab=2",
      "https://example.test/page/1?tab=2"
    ]);
    expect(now.at).toBe(3);
    panel.stop();
  });

  test("leaves its entry on a page moved away from, and takes it up again on the way back", async () => {
    const now = named();
    const panel = screen();

    await shown(panel);
    now.follow("https://example.test/page/2");
    panel.asked.value = false;
    panel.renew.value = "two";
    await nextTick();

    expect(now.entries).toHaveLength(3);
    expect(layerCount()).toBe(0);

    now.press();
    panel.renew.value = "one";
    await nextTick();
    now.settle();

    expect(layerCount()).toBe(1);

    now.press();
    await nextTick();

    expect(panel.open.value).toBe(false);
    expect(now.at).toBe(0);
    panel.stop();
  });
});

describe("the close watcher road", () => {
  // Watchers made with no press of the reader's between them, which one close request closes together, newest first.
  const standing: GroupedWatcher[] = [];

  class GroupedWatcher {
    onclose: (() => void) | null = null;

    constructor() {
      standing.push(this);
    }

    destroy(): void {
      const at = standing.indexOf(this);

      if (at !== -1) standing.splice(at, 1);
    }
  }

  function press(): void {
    for (const watcher of standing.splice(0).reverse()) watcher.onclose?.();
  }

  const agent = navigator.userAgent;

  beforeEach(() => {
    holdHistory(null);
    standing.length = 0;
    Object.assign(globalThis, { CloseWatcher: GroupedWatcher });
    Object.defineProperty(navigator, "userAgent", { value: "Android", configurable: true });
  });
  afterEach(() => {
    delete (globalThis as { CloseWatcher?: unknown }).CloseWatcher;
    Object.defineProperty(navigator, "userAgent", { value: agent, configurable: true });
  });

  test("closes the top layer alone for one press, and the one under it for the next", async () => {
    const closed: string[] = [];

    openLayer(() => closed.push("under"));
    openLayer(() => closed.push("over"));
    press();

    expect(closed).toEqual(["over"]);

    await new Promise((resolve) => setTimeout(resolve));
    press();

    expect(closed).toEqual(["over", "under"]);
  });
});

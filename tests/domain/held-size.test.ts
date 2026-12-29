import { afterAll, beforeAll, expect, test } from "bun:test";

import { isResizing } from "../../app/domain/held-size";

const transition = globalThis.CSSTransition;

beforeAll(() => {
  globalThis.CSSTransition = class {
    constructor(readonly transitionProperty: string) {}
  } as unknown as typeof CSSTransition;
});

afterAll(() => {
  globalThis.CSSTransition = transition;
});

function moving(property: string): Element {
  const content = document.createElement("div");
  const Transition = CSSTransition as unknown as new (property: string) => Animation;

  content.getAnimations = () => [new Transition(property)];

  return content;
}

test("a run folding by its share counts as the content changing size, a slide does not", () => {
  expect(isResizing(moving("--bmo-list-folded"))).toBe(true);
  expect(isResizing(moving("translate"))).toBe(false);
});

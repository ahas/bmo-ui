import { describe, expect, test } from "bun:test";

import { carriedTop, edgeScroll, inOrder, joinedPlace, landingPlace, roomOf, settledTop, slideOf, steppedPlace, stepWithin, SORTABLE_SCROLL_MOST_PX } from "../../app/domain/sortable";

import type { SortableBox, SortableReach } from "../../app/domain/sortable";

// The arithmetic of a sortable list's carry (`docs/components.md`, "Sortable lists"): five items 40px tall with an
// 8px space between them, read where they stood as the carry lifted.

const BOXES: SortableBox[] = [0, 1, 2, 3, 4].map((at) => ({ top: at * 48, bottom: at * 48 + 40 }));
const ALL: SortableReach = { movable: () => true, group: () => undefined };

describe("where a carried item lands", () => {
  test("past every item whose middle its own middle has passed, either way", () => {
    // The first item's middle carried just past the third item's middle.
    expect(landingPlace(BOXES, 0, 2 * 48 + 21, ALL)).toBe(2);
    expect(landingPlace(BOXES, 0, 2 * 48 + 19, ALL)).toBe(1);
    expect(landingPlace(BOXES, 4, 48 + 19, ALL)).toBe(1);
    expect(landingPlace(BOXES, 2, 2 * 48 + 20, ALL)).toBe(2);
  });

  test("never on an item that does not move, nor outside its own group", () => {
    const fixedLast: SortableReach = { movable: (index) => index !== 4, group: () => undefined };
    const twoGroups: SortableReach = { movable: () => true, group: (index) => (index < 2 ? "a" : "b") };

    expect(landingPlace(BOXES, 0, 1000, fixedLast)).toBe(3);
    expect(landingPlace(BOXES, 0, 1000, twoGroups)).toBe(1);
    expect(landingPlace(BOXES, 3, -1000, twoGroups)).toBe(2);
  });

  test("an arrow key moves it a place along its run and holds it at the run's ends", () => {
    const fixedFirst: SortableReach = { movable: (index) => index !== 0, group: () => undefined };

    expect(steppedPlace(5, 2, 2, 1, ALL)).toBe(3);
    expect(steppedPlace(5, 2, 4, 1, ALL)).toBe(4);
    expect(steppedPlace(5, 1, 1, -1, fixedFirst)).toBe(1);
    // Carried down and back, it comes home through its own place.
    expect(steppedPlace(5, 2, 3, -1, ALL)).toBe(2);
  });
});

describe("how the others make room and where the item settles", () => {
  test("each item passed slides by the carried item and the space after it, and no other moves", () => {
    const room = roomOf(BOXES, 1);

    expect(room).toBe(48);
    expect([0, 1, 2, 3, 4].map((index) => slideOf(index, 1, 3, room))).toEqual([0, 0, -48, -48, 0]);
    expect([0, 1, 2, 3, 4].map((index) => slideOf(index, 3, 1, room))).toEqual([0, 48, 48, 0, 0]);
  });

  test("the last item's room is the space before it", () => {
    expect(roomOf(BOXES, 4)).toBe(48);
    expect(roomOf([{ top: 0, bottom: 40 }], 0)).toBe(40);
  });

  test("it settles where the gap stands: under the last item passed going down, over it going up", () => {
    expect(settledTop(BOXES, 0, 2)).toBe(2 * 48);
    expect(settledTop(BOXES, 3, 1)).toBe(48);
    expect(settledTop(BOXES, 2, 2)).toBe(2 * 48);
  });
});

describe("the list's ends hold a carry", () => {
  test("the carried item is drawn no higher than the first item and no lower than the last, whatever its height", () => {
    const uneven: SortableBox[] = [{ top: 0, bottom: 40 }, { top: 48, bottom: 148 }, { top: 156, bottom: 196 }];

    expect(carriedTop(BOXES, 2, -500)).toBe(0);
    expect(carriedTop(BOXES, 2, 100)).toBe(100);
    expect(carriedTop(BOXES, 2, 500)).toBe(4 * 48);
    expect(carriedTop(uneven, 1, -500)).toBe(0);
    expect(carriedTop(uneven, 1, 500)).toBe(196 - 100);
  });

  test("an edge step goes only as far as the list still reaches past that edge", () => {
    const box = { top: 100, bottom: 500 };

    expect(stepWithin(18, { top: 100, bottom: 900 }, box)).toBe(18);
    expect(stepWithin(18, { top: -300, bottom: 507 }, box)).toBe(7);
    expect(stepWithin(18, { top: -300, bottom: 500 }, box)).toBe(0);
    expect(stepWithin(-18, { top: -300, bottom: 500 }, box)).toBe(-18);
    expect(stepWithin(-18, { top: 93, bottom: 900 }, box)).toBe(-7);
    expect(stepWithin(-18, { top: 100, bottom: 900 }, box)).toBe(0);
  });

  test("a list already in view, or ending short of the edge, is not scrolled either way", () => {
    const box = { top: 100, bottom: 500 };
    const short = { top: 150, bottom: 350 };

    expect(stepWithin(18, short, box)).toBe(0);
    expect(stepWithin(-18, short, box)).toBe(0);
  });
});

describe("the edge and the order a move stands", () => {
  test("the box scrolls faster the nearer the pointer is to its edge, and not at all away from it", () => {
    const box = { top: 100, bottom: 500 };

    expect(edgeScroll(box, 300)).toBe(0);
    expect(edgeScroll(box, 140)).toBeLessThan(0);
    expect(edgeScroll(box, 100)).toBeLessThan(edgeScroll(box, 140));
    expect(edgeScroll(box, 600)).toBe(SORTABLE_SCROLL_MOST_PX);
  });

  test("the items stand in the order set by key, with any the order does not name after them", () => {
    const items = [{ id: 1 }, { id: 2 }, { id: 3 }];

    expect(inOrder(items, null, (item) => item.id)).toBe(items);
    expect(inOrder(items, [2, 1], (item) => item.id).map((item) => item.id)).toEqual([2, 1, 3]);
  });
});

describe("over an item the carried one may join", () => {
  // The third item, whose box is 96 to 136 and its middle half 106 to 126.
  const third: SortableReach = { ...ALL, joins: (_, index) => index === 2 };

  test("it is over it in the middle half, from either side, and passes it only through the whole of that", () => {
    expect([105, 106, 126, 127].map((middle) => joinedPlace(BOXES, 0, middle, third))).toEqual([null, 2, 2, null]);
    expect([106, 126, 127].map((middle) => landingPlace(BOXES, 0, middle, third))).toEqual([1, 1, 2]);
    expect([126, 106, 105].map((middle) => landingPlace(BOXES, 4, middle, third))).toEqual([3, 3, 2]);
    expect(joinedPlace(BOXES, 4, 116, third)).toBe(2);
  });

  test("never an item it may not join, nor itself", () => {
    expect(joinedPlace(BOXES, 0, 68, third)).toBeNull();
    expect(joinedPlace(BOXES, 2, 116, third)).toBeNull();
    expect(joinedPlace(BOXES, 0, 116, ALL)).toBeNull();
  });

  test("an item of another group, or one that never moves, is joined all the same", () => {
    const apart: SortableReach = { movable: (index) => index !== 2, group: (index) => index, joins: third.joins };

    expect(joinedPlace(BOXES, 0, 116, apart)).toBe(2);
    expect(landingPlace(BOXES, 0, 130, apart)).toBe(0);
  });
});

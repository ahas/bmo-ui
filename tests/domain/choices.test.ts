import { describe, expect, test } from "bun:test";

import { choiceCount, choiceFields, cutTyped, cutValues, endsValue, namedChoice, narrowChoices, narrowChoicesInPlace, repeatedLabels, SEARCH_ABOVE, searchesChoices, typedValue } from "~/domain/choices";

// When the one select searches, what its search keeps, which words free entry offers as a new value
// and how words are cut into values at a screen's separators (`docs/components.md`, "Choosing a
// value"). How the search module matches words is its own
// test's; this one holds the select's list to it.

const fruits = ["Apple", "Banana", "Cherry", "Date", "Elderberry", "Fig", "Grape"].map((label) => ({ label, value: label.toLowerCase() }));

describe("whether a list searches", () => {
  test("not while it holds seven choices or fewer", () => {
    expect(SEARCH_ABOVE).toBe(7);
    expect(searchesChoices(fruits, false)).toBe(false);
    expect(searchesChoices([], false)).toBe(false);
  });

  test("once it holds more than seven", () => {
    expect(searchesChoices([...fruits, { label: "Honeydew", value: "honeydew" }], false)).toBe(true);
  });

  test("counting no heading or separator as a choice", () => {
    const headed = [{ type: "label" as const, label: "Fruit" }, ...fruits.slice(0, 4), { type: "separator" as const }, { type: "label" as const, label: "More" }, ...fruits.slice(4)];

    expect(choiceCount(headed)).toBe(7);
    expect(searchesChoices(headed, false)).toBe(false);
  });

  test("counting every group of a list drawn in groups", () => {
    expect(choiceCount([fruits.slice(0, 4), fruits.slice(4), [{ label: "Honeydew" }]])).toBe(8);
    expect(searchesChoices([fruits.slice(0, 4), fruits.slice(4), [{ label: "Honeydew" }]], false)).toBe(true);
  });

  test("always where a road finds its choices, however few it holds", () => {
    expect(searchesChoices([], true)).toBe(true);
  });

  test("always where it takes free entry, however few it holds", () => {
    expect(searchesChoices(fruits.slice(0, 3), false, true)).toBe(true);
    expect(searchesChoices(fruits.slice(0, 3), false, false)).toBe(false);
  });
});

describe("the new value free entry offers", () => {
  const headed = [{ type: "label" as const, label: "Grape" }, ...fruits.slice(0, 3)];

  test("is the words typed, their ends trimmed, where no choice shows them", () => {
    expect(typedValue(fruits.slice(0, 3), "  Apricot ")).toBe("Apricot");
    expect(typedValue(fruits.slice(0, 3), "App")).toBe("App");
    expect(typedValue(headed, "Grape")).toBe("Grape");
  });

  test("is none where nothing is typed", () => {
    expect(typedValue(fruits, "   ")).toBeNull();
  });

  test("is none where a choice already shows the words as its label, letter case folded, in any group", () => {
    expect(typedValue(fruits, "banana")).toBeNull();
    expect(typedValue([fruits.slice(0, 3), fruits.slice(3)], " FIG ")).toBeNull();
    expect(typedValue(["Red", "Green"], "green")).toBeNull();
  });

  test("reads the label by the key the select is handed", () => {
    expect(typedValue([{ name: "Lead" }], "lead", { label: "name", description: "note" })).toBeNull();
  });

  test("is none where a choice holds the words as its value, read by the value key", () => {
    expect(typedValue([{ label: "Engineer", value: "eng" }], "eng", { label: "label", description: "description", value: "value" })).toBeNull();
    expect(typedValue([{ label: "Engineer", value: "eng" }], "eng")).toBe("eng");
  });
});

describe("the choice words typed name", () => {
  test("is the first choice in any group whose label shows them, their ends trimmed and letter case folded", () => {
    expect(namedChoice([fruits.slice(0, 3), fruits.slice(3)], " fig ")).toBe(fruits[5]);
  });

  test("is no heading, and none where nothing is typed", () => {
    expect(namedChoice([{ type: "label" as const, label: "Grape" }], "Grape")).toBeUndefined();
    expect(namedChoice(fruits, "  ")).toBeUndefined();
  });
});

describe("the values words are cut into at a screen's separators", () => {
  test("are the pieces between each separator and each line break, their ends trimmed, the empty ones left out", () => {
    expect(cutValues(" one, two;;three\r\nfour\nfive ,", [",", ";"])).toEqual(["one", "two", "three", "four", "five"]);
  });

  test("are the words whole where they hold no separator, and none for words of nothing but separators", () => {
    expect(cutValues("one two", [","])).toEqual(["one two"]);
    expect(cutValues(" , ;", [",", ";"])).toEqual([]);
  });

  test("typed, end at the last separator, the words after it still being typed", () => {
    expect(cutTyped("one, two; thr", [",", ";"])).toEqual({ taken: ["one", "two"], left: " thr" });
    expect(cutTyped(",", [","])).toEqual({ taken: [], left: "" });
  });

  test("typed with no separator, end nothing and stay whole", () => {
    expect(cutTyped("one two", [",", ""])).toEqual({ taken: [], left: "one two" });
  });

  test("end a value only where the words hold a separator or a line break", () => {
    expect(endsValue("one two", [","])).toBe(false);
    expect(endsValue("one, two", [","])).toBe(true);
    expect(endsValue("one\ntwo", [])).toBe(true);
    expect(endsValue("one", [""])).toBe(false);
  });
});

describe("the words a choice shows", () => {
  test("are its label and the line under it, read by the keys the select is handed", () => {
    expect(choiceFields({ name: "Ada", note: "Engineering" }, { label: "name", description: "note" }).map((field) => field.text)).toEqual(["Ada", "Engineering"]);
  });

  test("are its own value where it is a plain value", () => {
    expect(choiceFields(42)[0]!.text).toBe("42");
  });

  test("leave the line under the label out where another choice shows the same label", () => {
    const keys = { label: "label", description: "description", repeated: new Set(["ada"]) };

    expect(choiceFields({ label: "Ada", description: "Lead" }, keys).map((field) => field.text)).toEqual(["Ada", "Lead"]);
    expect(choiceFields({ label: "Ben", description: "Intern" }, keys).map((field) => field.text)).toEqual(["Ben", ""]);
  });
});

describe("the labels more than one choice shows", () => {
  test("are each label shown twice or more, its ends trimmed and letter case folded, across groups", () => {
    const lists = [[{ label: "Ada" }, { label: "Ben" }], [{ type: "label" as const, label: "Ben" }, { label: " ada " }, { label: "Cora" }]];

    expect([...repeatedLabels(lists)]).toEqual(["ada"]);
  });

  test("are none where every label is its own", () => {
    expect(repeatedLabels([fruits]).size).toBe(0);
  });
});

describe("the search over choices told apart by the line under them", () => {
  const keys = { label: "label", description: "description" };
  const people = [
    { label: "Ada", description: "Design" },
    { label: "Ada", description: "Sales" },
    { label: "Ben", description: "Design" }
  ];

  test("matches the line only where the choice shows it", () => {
    const repeated = repeatedLabels([people], keys);

    expect<unknown>(narrowChoices(people, "design", { ...keys, repeated })).toEqual([people[0]]);
  });
});

describe("the choices kept for the words typed", () => {
  const people = [
    { type: "label" as const, label: "Design" },
    { label: "Ada", description: "Lead" },
    { label: "Ben", description: "Intern" },
    { type: "separator" as const },
    { type: "label" as const, label: "Sales" },
    { label: "Cora", description: "Lead" },
    { type: "separator" as const },
    { label: "Dan" }
  ];

  test("are every choice, headings and separators too, for no words", () => {
    expect(narrowChoices(people, "  ")).toBe(people);
  });

  test("match the label or the line under it, letter case folded", () => {
    expect(narrowChoices(fruits, "an").map((item) => (item as { label: string }).label)).toEqual(["Banana"]);
    expect<unknown>(narrowChoices(people, "INTERN")).toEqual([people[0], people[2]]);
  });

  test("keep a heading while any choice under it stands, and a separator only between parts that both stand", () => {
    expect<unknown>(narrowChoices(people, "lead")).toEqual([people[0], people[1], people[3], people[4], people[5]]);
    expect<unknown>(narrowChoices(people, "dan")).toEqual([people[7]]);
  });

  test("match no heading's own words", () => {
    expect<unknown>(narrowChoices(people, "Sales")).toEqual([]);
  });

  test("keep the groups of a list drawn in groups, dropping a group left with none", () => {
    expect(narrowChoices([fruits.slice(0, 3), fruits.slice(3)], "e")).toEqual([[fruits[0], fruits[2]], [fruits[3], fruits[4], fruits[6]]]);
    expect(narrowChoices([fruits.slice(0, 3), fruits.slice(3)], "fig")).toEqual([[fruits[5]]]);
  });

  test("kept in place, leave a group with none standing empty where it stood", () => {
    expect(narrowChoicesInPlace([fruits.slice(0, 3), fruits.slice(3)], "fig")).toEqual([[], [fruits[5]]]);
  });
});

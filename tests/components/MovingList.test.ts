import { afterAll, beforeAll, expect, test } from "bun:test";
import { createApp, h, nextTick, shallowRef } from "vue";

import { MovingListGroup } from "../../app/domain/moving-list-group";

// How a list folding its neighbours together moves them (`docs/design.md`, "Motion"), its items' places stood
// in for: 40px tall, one under another.

const FOLDED = "--bmo-list-folded";
const bounds = Element.prototype.getBoundingClientRect;
const offsets = ["offsetTop", "offsetHeight"].map((name) => [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)!] as const);
// The styles each item stood in as the page was last laid out with its transition off.
const startedAt = new Map<string, string>();

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetTop", {
    configurable: true,
    get(this: HTMLElement) {
      return Array.from(this.parentElement?.children ?? []).indexOf(this) * 40;
    }
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get(this: HTMLElement) {
      for (const item of this.parentElement?.querySelectorAll<HTMLElement>("li") ?? []) {
        if (item.style.transition !== "none") continue;

        startedAt.set(item.id, [item.style.getPropertyValue(FOLDED), item.style.clipPath, item.style.marginBottom].filter(Boolean).join(" "));
      }

      return 40;
    }
  });
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const index = this.tagName === "LI" ? Array.from(this.parentElement?.children ?? []).indexOf(this) : 0;

    return new DOMRect(0, index * 40, 0, 40);
  };
});

afterAll(() => {
  for (const [name, descriptor] of offsets) Object.defineProperty(HTMLElement.prototype, name, descriptor);
  Element.prototype.getBoundingClientRect = bounds;
});

function opened(all: string[]) {
  const items = shallowRef(all);
  const root = document.body.appendChild(document.createElement("div"));
  const app = createApp({
    render: () =>
      h(MovingListGroup, { folding: "together", filling: "unfolds" }, { default: () => items.value.map((key) => h("li", { key, id: key }, key)) })
  });

  app.mount(root);

  const item = (key: string) => root.querySelector<HTMLElement>(`#${key}`)!;

  return { items, item, close: () => (app.unmount(), root.remove()) };
}

test("a run opened again while it folds unfolds from where it stands", async () => {
  const list = opened(["head", "a", "b", "tail"]);

  list.items.value = ["head", "tail"];
  await nextTick();
  // A quarter of the way folded.
  list.item("a").style.setProperty(FOLDED, "0.25");
  startedAt.clear();
  list.items.value = ["head", "a", "b", "tail"];
  await nextTick();

  expect(startedAt.get("a")).toBe("0.25 inset(0 0 calc(var(--bmo-list-folded) * 80px - 40px) 0)");
  expect(startedAt.get("b")).toBe("0.25 inset(0 0 calc(var(--bmo-list-folded) * 80px - 0px) 0) calc(0px - var(--bmo-list-folded) * 80px)");
  list.close();
});

test("a lone item folds by its clip and keeps its size", async () => {
  const list = opened(["head", "a", "tail"]);
  const item = list.item("a");

  list.items.value = ["head", "tail"];
  await nextTick();

  expect(item.style.getPropertyValue(FOLDED)).toBe("1");
  expect(item.style.clipPath).toBe("inset(0 0 calc(var(--bmo-list-folded) * 40px - 0px) 0)");
  expect(item.style.marginBottom).toBe("calc(0px - var(--bmo-list-folded) * 40px)");
  expect(item.style.height).toBe("");
  list.close();
});

test("a run folded again while it unfolds gives back its room from its own margin", async () => {
  const sheet = document.head.appendChild(document.createElement("style"));
  sheet.textContent = "li { margin-bottom: 8px }";
  const list = opened(["head", "a", "b", "tail"]);

  list.items.value = ["head", "tail"];
  await nextTick();
  list.items.value = ["head", "a", "b", "tail"];
  await nextTick();
  list.items.value = ["head", "tail"];
  await nextTick();

  expect(list.item("b").style.marginBottom).toBe("calc(8px - var(--bmo-list-folded) * 88px)");
  list.close();
  sheet.remove();
});

test("items carried by a fold under way slide no second time", async () => {
  const list = opened(["head", "a", "b", "tail"]);

  list.items.value = ["head", "tail"];
  await nextTick();
  list.items.value = ["head", "new", "tail"];
  await nextTick();

  expect(list.item("tail").classList.contains("bmo-list-move")).toBe(false);
  list.close();
});

test("items changing order during a fold slide to their new places", async () => {
  const list = opened(["head", "a", "x", "y", "tail"]);

  list.items.value = ["head", "x", "y", "tail"];
  await nextTick();
  list.items.value = ["head", "y", "x", "tail"];
  await nextTick();

  expect(list.item("x").classList.contains("bmo-list-move")).toBe(true);
  list.close();
});

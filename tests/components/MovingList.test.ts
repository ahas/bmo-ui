import { afterAll, beforeAll, expect, test } from "bun:test";
import { createApp, h, nextTick, shallowRef } from "vue";

import { MovingListGroup } from "../../app/domain/moving-list-group";

// How a list folding its neighbours together moves them (`docs/design.md`, "Motion"), its items' places stood
// in for: 40px tall, one under another.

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
        if (item.style.transition === "none") startedAt.set(item.id, `${item.style.clipPath} ${item.style.marginBottom}`.trim());
      }

      return 40;
    }
  });
});

afterAll(() => {
  for (const [name, descriptor] of offsets) Object.defineProperty(HTMLElement.prototype, name, descriptor);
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
  list.item("b").style.marginBottom = "-20px";
  startedAt.clear();
  list.items.value = ["head", "a", "b", "tail"];
  await nextTick();

  expect(startedAt.get("a")).toBe("inset(0 0 -20px 0)");
  expect(startedAt.get("b")).toBe("inset(0 0 20px 0) -20px");
  list.close();
});

test("a lone item folds by its clip and keeps its size", async () => {
  const list = opened(["head", "a", "tail"]);
  const item = list.item("a");

  list.items.value = ["head", "tail"];
  await nextTick();

  expect(item.style.clipPath).toBe("inset(0 0 40px 0)");
  expect(item.style.marginBottom).toBe("-40px");
  expect(item.style.height).toBe("");
  list.close();
});

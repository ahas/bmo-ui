import { plugin } from "bun";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { computed, createApp, defineComponent, h, nextTick, onBeforeUnmount, onMounted, onScopeDispose, ref, shallowRef, watch } from "vue";
import { compileScript, parse } from "vue/compiler-sfc";

import type { Component } from "vue";

// What a sortable list answers its host when a carried item is let go (`docs/components.md`, "Sortable lists"),
// compiled as a host's build compiles it, its items' boxes stood in for: 40px tall with an 8px space between.

plugin({
  name: "layer sortable components",
  setup(build) {
    build.onLoad({ filter: /(SortableList|SortableHandle)\.vue$/ }, async (args) => {
      const { descriptor } = parse(await Bun.file(args.path).text(), { filename: args.path });

      return { contents: compileScript(descriptor, { id: "sortable", inlineTemplate: true }).content, loader: "ts" };
    });
    build.onLoad({ filter: /MovingList\.vue$/ }, () => ({
      contents: `export { MovingListGroup as default } from "../domain/moving-list-group";`,
      loader: "ts"
    }));
  }
});

// What Nuxt imports for a component by itself.
Object.assign(globalThis, { computed, nextTick, onBeforeUnmount, onMounted, onScopeDispose, ref, watch });

const { default: SortableList } = (await import(new URL("../../app/components/SortableList.vue", import.meta.url).pathname)) as { default: Component };

const measured = HTMLElement.prototype.getBoundingClientRect;

beforeAll(() => {
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
    const place = this.dataset.sortableIndex;
    const top = place === undefined ? 0 : Number(place) * 48;

    return { top, bottom: top + (place === undefined ? 136 : 40), left: 0, right: 200 } as DOMRect;
  };
});

afterAll(() => {
  HTMLElement.prototype.getBoundingClientRect = measured;
});

function opened(answer?: Promise<void>) {
  const answered: [string, number, number][] = [];
  const carries: boolean[] = [];
  const items = shallowRef(["a", "b", "c"]);
  const root = document.body.appendChild(document.createElement("div"));
  const app = createApp(
    defineComponent(() => () =>
      h(SortableList, {
        items: items.value,
        itemKey: (item: unknown) => item as string,
        itemLabel: (item: unknown) => item as string,
        joins: (_: unknown, onto: unknown) => onto === "c",
        onJoin: (from: number, onto: number) => {
          answered.push(["join", from, onto]);

          return answer;
        },
        onMove: (from: number, to: number) => answered.push(["move", from, to]),
        onCarry: (carrying: boolean) => carries.push(carrying)
      })
    )
  );

  app.config.globalProperties.$t = (key: string) => key;
  app.component("UIcon", defineComponent(() => () => h("i")));
  app.mount(root);

  return { answered, carries, items, root, close: () => (app.unmount(), root.remove()) };
}

async function settled(): Promise<void> {
  for (let turn = 0; turn < 4; turn += 1) await nextTick();
}

// Carries the first item by its handle until its middle stands at `middle`, and lets it go there.
async function carried(root: Element, middle: number): Promise<void> {
  const pointer = (type: string, clientY: number) => new PointerEvent(type, { button: 0, isPrimary: true, pointerId: 1, pointerType: "mouse", clientX: 10, clientY, bubbles: true });

  root.querySelector("[data-sortable-handle]")!.dispatchEvent(pointer("pointerdown", 20));
  window.dispatchEvent(pointer("pointermove", middle));
  window.dispatchEvent(pointer("pointerup", middle));
  await settled();
}

const held = (root: Element) => root.querySelector("[data-sortable-carried]") !== null;

describe("letting a carried item go", () => {
  test("over an item it may join answers the join, even with no item passed, and no move", async () => {
    const list = opened();

    // The third item's box is 96 to 136: its middle half is over it.
    await carried(list.root, 116);

    expect(list.answered).toEqual([["join", 0, 2]]);
    expect(list.carries).toEqual([true, false]);
    expect(held(list.root)).toBe(false);
    list.close();
  });

  test("through that item's whole middle answers a move past it", async () => {
    const list = opened();

    await carried(list.root, 130);

    expect(list.answered).toEqual([["move", 0, 2]]);
    list.close();
  });

  test("holds the carry until the join's answer settles", async () => {
    const answer = Promise.withResolvers<void>();
    const list = opened(answer.promise);

    await carried(list.root, 116);

    expect(held(list.root)).toBe(true);
    expect(list.carries).toEqual([true, false]);

    answer.resolve();
    await answer.promise;
    await settled();

    expect(held(list.root)).toBe(false);
    list.close();
    expect(list.carries).toEqual([true, false]);
  });

  test("keeps a pending join's carry through the same items read again, and lets it go once they change", async () => {
    const list = opened(new Promise<void>(() => {}));

    await carried(list.root, 116);
    list.items.value = ["a", "b", "c"];
    await settled();

    expect(held(list.root)).toBe(true);

    list.items.value = ["b", "a", "c"];
    await settled();

    expect(held(list.root)).toBe(false);
    expect(list.carries).toEqual([true, false]);
    list.close();
  });
});

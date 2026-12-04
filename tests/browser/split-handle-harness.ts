import ui from "@nuxt/ui/vue-plugin";
import { createApp, defineComponent, h, onMounted, reactive } from "vue";

import UApp from "@nuxt/ui/components/App.vue";
import USplitter from "@nuxt/ui/components/Splitter.vue";

import SplitHandle from "../../app/components/SplitHandle.vue";
import { SPLIT_HANDLE } from "../../app/domain/side-parts";
import sheet from "./split-handle-harness.css?inline";

// The shared splitter (`docs/components.md`, "Parting two regions") on a page that says nothing else.
// The top band is a list sized by the shared handle beside a body that is all frame, the way a page
// holding another unit's screen stands; the middle band is the component library's splitter wearing
// the shared style, its second region a frame too; the bottom band stacks two regions behind an
// upright handle. The test reads and sets the page's state through `window.split`.

const FRAME = "<!doctype html><html><body style='margin:0;height:100vh;background:#888'></body></html>";

const state = reactive({ width: 200, height: 80, drags: 0, ends: 0, nudges: [] as number[] });

const Page = defineComponent(() => {
  onMounted(() => {
    (window as unknown as { split: typeof state }).split = state;
  });

  const frame = (id: string) => h("iframe", { id, srcdoc: FRAME, class: "block size-full border-0" });

  return () =>
    h(UApp, null, () =>
      h("div", { class: "flex flex-col" }, [
        h("button", { id: "before", class: "h-8 self-start" }, "Before"),
        h("div", { class: "flex h-60", "data-band": "own" }, [
          h("div", { id: "list", class: "shrink-0 overflow-hidden", style: { width: `${state.width}px` } }, "List"),
          h(SplitHandle, {
            label: "List width",
            size: state.width,
            min: 120,
            max: 600,
            "onUpdate:size": (size: number) => (state.width = size),
            onDragging: (on: boolean) => (on ? (state.drags += 1) : (state.ends += 1)),
            onNudge: (by: number) => state.nudges.push(by)
          }),
          h("div", { class: "min-w-0 flex-1" }, frame("own-frame"))
        ]),
        h(
          USplitter,
          {
            items: [
              { id: "left", slot: "left", order: 1, defaultSize: 30, minSize: 10, maxSize: 80 },
              { id: "right", slot: "right", order: 2, minSize: 20 }
            ],
            ui: { handle: SPLIT_HANDLE },
            class: "h-60",
            "data-band": "library"
          },
          { left: () => h("div", { id: "library-left", class: "size-full" }, "Left"), right: () => frame("library-frame") }
        ),
        h("div", { class: "flex h-80 flex-col", "data-band": "stacked" }, [
          h("div", { id: "top", class: "shrink-0 overflow-hidden", style: { height: `${state.height}px` } }, "Top"),
          h(SplitHandle, { label: "Top height", orientation: "vertical", size: state.height, min: 40, max: 240, "onUpdate:size": (size: number) => (state.height = size) }),
          h("div", { class: "min-h-0 flex-1" }, "Bottom")
        ]),
      ])
    );
});

const style = document.createElement("style");

style.textContent = sheet;
document.head.append(style);

createApp(Page).use(ui).mount("#page");

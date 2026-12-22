import ui from "@nuxt/ui/vue-plugin";
import { createApp, defineComponent, h, nextTick, onMounted, onScopeDispose, ref, watch } from "vue";
import { createI18n } from "vue-i18n";

import UApp from "@nuxt/ui/components/App.vue";

import ChoiceTree from "../../app/components/ChoiceTree.vue";
import { markPainted } from "../../app/domain/loading";
import { watchOverlays } from "../../app/domain/overlays";
import sheet from "./harness.css?inline";

import type { SideNode } from "../../app/domain/side-parts";

// The side tree (`docs/components.md`, "Choosing from a side tree") on a page that says nothing else:
// three companies, the first holding a unit with a team under it and a second unit wearing a badge, the
// key chosen written in the body. The test reaches the choices and the drops handed over through
// `window.tree`; the rows take a drag of the harness's own kind, every row but the third company's. The
// page stands outside Nuxt, so the library is installed as a Vue plugin and the words are handed over
// here.

Object.assign(globalThis, {
  watch,
  nextTick,
  onScopeDispose,
  useRouter: () => ({ options: {}, beforeEach: () => undefined })
});

const WORDS = {
  common: {
    action: { expand: "Expand", collapse: "Collapse" },
    aria: { search_named: "Search {name}", holds_chosen: "Holds the chosen" },
    placeholder: { search: "Search" },
    status: { loading: "Loading", no_choices: "No choices", no_match: "Nothing found" }
  }
};

// The kind of data a drag carries that the rows take.
const HARNESS_DRAG = "application/x-harness-rows";

const NODES: SideNode[] = [
  {
    key: "north",
    label: "Northwind",
    children: [
      { key: 2, label: "Sales", icon: "i-material-symbols-domain", children: [{ key: 3, label: "Field team" }] },
      { key: 4, label: "Support", badge: "Desk" }
    ]
  },
  { key: "atlas", label: "Atlas" },
  { key: "beacon", label: "Beacon" }
];

interface TreeState {
  choices: (string | number)[];
  drops: (string | number)[];
}

const state = ref<TreeState>({ choices: [], drops: [] });
const chosen = ref<string | number>(3);

const Page = defineComponent(() => {
  onMounted(() => {
    (window as unknown as { tree: typeof state.value }).tree = state.value;
  });

  return () =>
    h(UApp, null, () =>
      h("div", { style: "height:100dvh", class: "flex min-h-0 flex-col" }, [
        h(
          ChoiceTree,
          {
            label: "Organisations",
            nodes: NODES,
            chosen: chosen.value,
            saveId: "harness-tree",
            failure: "",
            reading: false,
            openerInBody: false,
            onChoose: (key: string | number) => {
              state.value.choices.push(key);
              chosen.value = key;
            },
            dropTypes: [HARNESS_DRAG],
            dropTakes: (key: string | number) => key !== "beacon",
            onDrop: (key: string | number) => state.value.drops.push(key)
          },
          { default: () => h("p", { id: "chosen", class: "p-4 text-sm" }, String(chosen.value)) }
        )
      ])
    );
});

const style = document.createElement("style");

style.textContent = sheet;
document.head.append(style);

Object.assign(useAppConfig(), { bmoUi: { zone: "UTC", locale: "en-GB" } });

createApp(Page)
  .use(createI18n({ legacy: false, locale: "en", messages: { en: WORDS }, missingWarn: false, fallbackWarn: false }))
  .use(ui)
  .mount("#page");

markPainted();
watchOverlays();

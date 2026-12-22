import ui from "@nuxt/ui/vue-plugin";
import { createApp, defineComponent, h, nextTick, onScopeDispose, ref, watch } from "vue";
import { createI18n } from "vue-i18n";

import UApp from "@nuxt/ui/components/App.vue";

import ChoiceSidebar from "../../app/components/ChoiceSidebar.vue";
import { markPainted } from "../../app/domain/loading";
import { watchOverlays } from "../../app/domain/overlays";
import sheet from "./harness.css?inline";

import type { SideEntry } from "../../app/domain/side-parts";

// The side list (`docs/components.md`, "Choosing from a side list") on a page that says nothing else:
// two companies under their headings, the first with a unit and a team under it indented by depth and
// the team carrying a line under its label, then nine more companies, with the value chosen written in
// the body. The page stands outside Nuxt, so the library is installed as a Vue plugin and the words are
// handed over here.

Object.assign(globalThis, {
  watch,
  nextTick,
  onScopeDispose,
  useRouter: () => ({ options: {}, beforeEach: () => undefined })
});

const WORDS = {
  common: {
    aria: { search_named: "Search {name}" },
    placeholder: { search: "Search" },
    status: { loading: "Loading", no_choices: "No choices", no_match: "Nothing found" }
  }
};

const MORE = ["Atlas", "Beacon", "Cobalt", "Delta", "Ember", "Falcon", "Garnet", "Harbor", "Indigo"];

const ENTRIES: SideEntry[] = [
  { type: "label", label: "Northwind" },
  { value: 1, label: "Northwind" },
  { value: 2, label: "Sales", depth: 1 },
  { value: 3, label: "Field team", depth: 2, line: "Northwind / Sales" },
  { type: "label", label: "Others" },
  ...MORE.map((label, index) => ({ value: 10 + index, label }))
];

const chosen = ref<string | number>(1);

const Page = defineComponent(() => () =>
  h(UApp, null, () =>
    h("div", { style: "height:100dvh", class: "flex min-h-0 flex-col" }, [
      h(
        ChoiceSidebar,
        {
          label: "Organisations",
          entries: ENTRIES,
          chosen: chosen.value,
          saveId: "harness-sidebar",
          listed: true,
          openerInBody: false,
          failure: "",
          reading: false,
          onChoose: (value: string | number) => (chosen.value = value)
        },
        { default: () => h("p", { id: "chosen", class: "p-4 text-sm" }, String(chosen.value)) }
      )
    ])
  )
);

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

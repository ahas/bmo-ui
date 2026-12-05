import ui from "@nuxt/ui/vue-plugin";
import { createApp, defineComponent, h, nextTick, onMounted, onScopeDispose, ref, watch } from "vue";
import { createI18n } from "vue-i18n";

import UApp from "@nuxt/ui/components/App.vue";
import UButton from "@nuxt/ui/components/Button.vue";
import UDropdownMenu from "@nuxt/ui/components/DropdownMenu.vue";
import UInput from "@nuxt/ui/components/Input.vue";
import UModal from "@nuxt/ui/components/Modal.vue";
import USelect from "@nuxt/ui/components/Select.vue";

import ChoiceSidebar from "../../app/components/ChoiceSidebar.vue";
import DataTable from "../../app/components/DataTable.vue";
import DataTableSkeleton from "../../app/components/DataTableSkeleton.vue";
import IconButton from "../../app/components/IconButton.vue";
import { markPainted } from "../../app/domain/loading";
import { watchOverlays } from "../../app/domain/overlays";
import sheet from "./choice-sidebar-harness.css?inline";

import type { SideChoice, SideEntry } from "../../app/domain/side-parts";
import type { Component } from "vue";

// The side list (`docs/components.md`, "Choosing from a side list") on a page that says nothing else:
// two companies under their headings, the first with a unit and a team under it indented by depth and
// the team carrying a line under its label, then nine more companies, with an add at the head and the
// value chosen written in the body. The add opens the screen's dialog, set up with the page ahead of
// the list and so ahead of its phone drawer, holding a name field, a kind chosen from a select, a
// clear button with its tooltip, and a save that writes the kind and the name onto the body's words.
// The test reaches the page's state through `window.sidebar`: it
// lays the list aside, has the body place the phone's opener in a toolbar row of its own, takes the
// entries away as unread, says the read failed, counts the refreshes asked for, heads the body with
// the shared table or its placeholder above the words, and stands a menu at each row's trailing end.
// The page stands outside Nuxt, so the library is installed as a Vue plugin and the words are handed
// over here.

Object.assign(globalThis, {
  watch,
  nextTick,
  onScopeDispose,
  useRouter: () => ({ options: {}, beforeEach: () => undefined })
});

const WORDS = {
  common: {
    action: { refresh: "Refresh" },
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

// What heads the body: the value chosen in words alone, or the shared table of the choices or the
// table's placeholder above them.
type SidebarBody = "words" | "table" | "skeleton";

const COLUMNS = [
  { accessorKey: "label", header: "Name" },
  { accessorKey: "value", header: "Number" }
];

interface SidebarState {
  body: SidebarBody;
  listed: boolean;
  // Whether the body places the phone's opener in a toolbar row of its own.
  openerInBody: boolean;
  entries: SideEntry[] | null;
  failure: string;
  retries: number;
  // Whether each row carries a menu at its trailing end, and what its menu last set, as `value:state`.
  trailing: boolean;
  set: string;
}

const state = ref<SidebarState>({ body: "words", listed: true, openerInBody: false, entries: ENTRIES, failure: "", retries: 0, trailing: false, set: "" });
const chosen = ref<string | number>(1);
const adding = ref(false);
const name = ref("");
const kind = ref("Company");
const saved = ref("");

// The screen's dialog the add opens: set up ahead of everything the page floats later.
const AddDialog = defineComponent(
  () => () =>
    h(
      UModal,
      { open: adding.value, title: "New organisation", "onUpdate:open": (open: boolean) => (adding.value = open) },
      {
        body: () =>
          h("div", { class: "flex flex-col gap-2" }, [
            h(UInput as Component, { modelValue: name.value, "onUpdate:modelValue": (value: string) => (name.value = value), "data-dialog-name": "" }),
            h("div", { class: "flex items-center gap-2" }, [
              h(USelect as Component, { modelValue: kind.value, items: ["Company", "Unit", "Team"], "onUpdate:modelValue": (value: string) => (kind.value = value), "data-dialog-kind": "" }),
              h(IconButton, { size: "sm", icon: "i-material-symbols-search", label: "Clear", "data-dialog-clear": "", onClick: () => (name.value = "") })
            ])
          ]),
        footer: () => [
          h(UButton, { label: "Cancel", color: "neutral", variant: "ghost", "data-dialog-cancel": "", onClick: () => (adding.value = false) }),
          h(UButton, { label: "Save", "data-dialog-save": "", onClick: () => ((saved.value = `${kind.value} ${name.value}`), (adding.value = false)) })
        ]
      }
    )
);

const Page = defineComponent(() => {
  onMounted(() => {
    (window as unknown as { sidebar: typeof state.value }).sidebar = state.value;
  });

  return () =>
    h(UApp, null, () => [
      h(AddDialog),
      h("div", { style: "height:100dvh", class: "flex min-h-0 flex-col" }, [
        h(
          ChoiceSidebar,
          {
            label: "Organisations",
            entries: state.value.entries,
            chosen: chosen.value,
            saveId: "harness-sidebar",
            listed: state.value.listed,
            openerInBody: state.value.openerInBody,
            failure: state.value.failure,
            reading: false,
            onChoose: (value: string | number) => (chosen.value = value),
            onRetry: () => (state.value.retries += 1)
          },
          {
            ...(state.value.trailing ? { trailing: ({ entry }: { entry: SideChoice }) => rowMenu(entry) } : {}),
            actions: () => h(IconButton, { size: "sm", icon: "i-material-symbols-search", label: "Add", "data-add": "", onClick: () => (adding.value = true) }),
            default: ({ opener }: { opener: Component }) => [
              state.value.openerInBody ? h("div", { class: "flex h-12 shrink-0 items-center gap-2 px-2", "data-toolbar": "" }, [h(opener), h(IconButton, { size: "sm", icon: "i-material-symbols-search", label: "Filter", "data-filter": "" })]) : null,
              state.value.body === "table" ? h(DataTable, { data: MORE.map((label, index) => ({ label, value: 10 + index })), columns: COLUMNS, layout: "fill" }) : null,
              state.value.body === "skeleton" ? h(DataTableSkeleton, { headers: COLUMNS.map((column) => column.header), layout: "fill", label: "Loading" }) : null,
              h("p", { id: "chosen", class: "p-4 text-sm", "data-saved": saved.value }, String(chosen.value))
            ]
          }
        )
      ])
    ]);
});

// A row's menu: the states a row may be set to, each press written to the page's state.
function rowMenu(entry: SideChoice) {
  const items = ["Open", "Done"].map((label) => ({ label, onSelect: () => (state.value.set = `${entry.value}:${label}`) }));

  return h(UDropdownMenu, { items, content: { align: "end" } }, () => h(IconButton, { size: "sm", icon: "i-material-symbols-more-vert", label: `State of ${entry.label}`, "data-row-menu": entry.value }));
}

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

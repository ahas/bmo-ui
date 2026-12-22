import ui from "@nuxt/ui/vue-plugin";
import { createApp, defineComponent, h, nextTick, onScopeDispose, ref, shallowRef, watch } from "vue";
import { createI18n } from "vue-i18n";

import UApp from "@nuxt/ui/components/App.vue";
import UButton from "@nuxt/ui/components/Button.vue";
import UDrawer from "@nuxt/ui/components/Drawer.vue";
import UModal from "@nuxt/ui/components/Modal.vue";

import ChoiceSelect from "../../app/components/ChoiceSelect.vue";
import { markPainted } from "../../app/domain/loading";
import { watchOverlays } from "../../app/domain/overlays";
import sheet from "./harness.css?inline";

import type { SelectMenuItem } from "@nuxt/ui";

// The one select (`docs/components.md`, "Choosing a value") on a page that says nothing else: a dozen
// cities under two headings each with a line under it, people found over a stand-in road that answers at
// once, refuses the word "fail", holds its answer to "slow" until the test lets it go and finds nobody
// for anything else unmatched, the same people chosen several at a time by an id over a second road, two
// tags chosen several at a time over a road that holds its answer to words opening on "slow", taking
// free entry ended at a comma or a semicolon and taking the words left as the list closes, with the
// values chosen written beside them, four teams among them a choice of nothing keyed by the empty string
// with the value chosen written beside them, and a dialog and a drawer each holding the dozen cities
// once more, opened from buttons under them all. The page stands outside Nuxt, so the library is
// installed as a Vue plugin, the words are handed over here and the layer's registry of floating things
// is started as its plugin starts it.

// The layer's code reaches the framework's own names without importing them, since Nuxt binds them
// in a host; a page standing outside Nuxt hands the same names over before anything opens.
Object.assign(globalThis, {
  watch,
  nextTick,
  onScopeDispose,
  useRouter: () => ({ options: {}, beforeEach: () => undefined })
});

const WORDS = {
  common: {
    action: { add_choice: 'Add "{value}"' },
    error: { choices_find_failed: "Search failed" },
    placeholder: { search: "Search" },
    status: { loading: "Loading", no_choices: "No choices", no_match: "Nothing found" }
  }
};

const CITIES: SelectMenuItem[] = [
  { type: "label", label: "North" },
  ...["Berlin", "Dublin", "Oslo", "Riga", "Tallinn", "Vienna"].map((label) => ({ label, value: label.toLowerCase(), description: "Cold winters" })),
  { type: "separator" },
  { type: "label", label: "South" },
  ...["Athens", "Lisbon", "Madrid", "Rome", "Seville", "Valletta"].map((label) => ({ label, value: label.toLowerCase(), description: "Warm winters" }))
];

const PEOPLE = ["Ada Byron", "Alan Moor", "Grace Hill", "Linus Park"];

// Members found over a second road, each chosen by an id its label does not hold.
const MEMBERS = PEOPLE.map((label, index) => ({ label, value: 20 + index }));

// Lets the held answer to "slow" go.
let letGo: () => void = () => undefined;

Object.assign(window, { letAnswerGo: () => letGo() });

const TEAMS = [{ label: "Nobody", value: "" }, ...["Design", "Research", "Support"].map((label) => ({ label, value: label.toLowerCase() }))];

async function findPeople(words: string): Promise<SelectMenuItem[]> {
  if (words === "fail") throw new Error("refused");
  if (words === "slow") return await new Promise((resolve) => (letGo = () => resolve([{ label: "Sam Lowe", value: "Sam Lowe" }])));

  return PEOPLE.filter((name) => name.toLowerCase().includes(words.toLowerCase())).map((label) => ({ label, value: label }));
}

async function findMembers(words: string): Promise<SelectMenuItem[]> {
  return MEMBERS.filter((member) => member.label.toLowerCase().includes(words.toLowerCase()));
}

// The tags a road finds, which never answers words opening on "slow".
function findTags(known: () => SelectMenuItem[]): (words: string) => Promise<SelectMenuItem[]> {
  return async (words) => {
    if (words.trim().toLowerCase().startsWith("slow")) return await new Promise(() => undefined);

    return known().filter((tag) => (tag as { label: string }).label.toLowerCase().includes(words.trim().toLowerCase()));
  };
}

const Page = defineComponent(() => {
  const city = ref<string>();
  const person = ref<string>();
  const members = ref<number[]>([]);

  const tags = shallowRef<SelectMenuItem[]>(["Drawing", "Writing"].map((label) => ({ label, value: label })));
  const tagsChosen = ref<string[]>([]);
  const findTag = findTags(() => tags.value);

  function addTag(value: string): void {
    tags.value = [...tags.value, { label: value, value }];
    tagsChosen.value = [...tagsChosen.value, value];
  }

  const team = ref<string>("design");
  const dialog = ref(false);
  const cityInDialog = ref<string>();
  const drawer = ref(false);
  const cityInDrawer = ref<string>();

  return () =>
    h(UApp, null, () =>
      h("div", { class: "flex flex-col items-start gap-4 p-4" }, [
        h(ChoiceSelect, { id: "long", items: CITIES, valueKey: "value", modelValue: city.value, "onUpdate:modelValue": (value: string) => (city.value = value), class: "w-48" }),
        h(ChoiceSelect, { id: "found", items: [], find: findPeople, findPauseMs: 0, valueKey: "value", modelValue: person.value, "onUpdate:modelValue": (value: string) => (person.value = value), class: "w-48" }),
        h(ChoiceSelect, {
          id: "members",
          items: [],
          find: findMembers,
          findPauseMs: 0,
          multiple: true,
          valueKey: "value",
          modelValue: members.value,
          "onUpdate:modelValue": (value: number[]) => (members.value = value),
          class: "w-48"
        }),
        h("div", { class: "flex items-center gap-4" }, [
          h(ChoiceSelect, {
            id: "cut",
            items: tags.value,
            find: findTag,
            findPauseMs: 0,
            createItem: true,
            multiple: true,
            separators: [",", ";"],
            takeOnClose: true,
            valueKey: "value",
            modelValue: tagsChosen.value,
            "onUpdate:modelValue": (value: string[]) => (tagsChosen.value = value),
            onCreate: addTag,
            class: "w-48"
          }),
          h("output", { id: "cut-value" }, JSON.stringify(tagsChosen.value))
        ]),
        h("div", { class: "flex items-center gap-4" }, [
          h(ChoiceSelect, { id: "team", items: TEAMS, valueKey: "value", modelValue: team.value, "onUpdate:modelValue": (value: string) => (team.value = value), class: "w-48" }),
          h("output", { id: "team-value" }, JSON.stringify(team.value))
        ]),
        h("div", { class: "flex gap-4" }, [
          h(UButton, { id: "open-dialog", label: "Open dialog", onClick: () => (dialog.value = true) }),
          h(UButton, { id: "open-drawer", label: "Open drawer", onClick: () => (drawer.value = true) })
        ]),
        h(
          UModal,
          { open: dialog.value, "onUpdate:open": (value: boolean) => (dialog.value = value), title: "Dialog" },
          {
            body: () =>
              h(ChoiceSelect, { id: "in-dialog", items: CITIES, valueKey: "value", modelValue: cityInDialog.value, "onUpdate:modelValue": (value: string) => (cityInDialog.value = value), class: "w-48" })
          }
        ),
        h(
          UDrawer,
          { open: drawer.value, "onUpdate:open": (value: boolean) => (drawer.value = value), title: "Drawer" },
          {
            body: () =>
              h(ChoiceSelect, { id: "in-drawer", items: CITIES, valueKey: "value", modelValue: cityInDrawer.value, "onUpdate:modelValue": (value: string) => (cityInDrawer.value = value), class: "w-48" })
          }
        )
      ])
    );
});

const style = document.createElement("style");

style.textContent = sheet;
document.head.append(style);

// The library's build answers its own app configuration, which holds none of the layer's settings;
// the locale letter case is folded in is set on it as a host's configuration sets it.
Object.assign(useAppConfig(), { bmoUi: { zone: "UTC", locale: "en-GB" } });

createApp(Page)
  .use(createI18n({ legacy: false, locale: "en", messages: { en: WORDS }, missingWarn: false, fallbackWarn: false }))
  .use(ui)
  .mount("#page");

// The page is drawn in the browser alone, so it is painted as it mounts, as the painted plugin says of a host.
markPainted();
watchOverlays();

import ui from "@nuxt/ui/vue-plugin";
import { createApp, defineComponent, h, nextTick, onScopeDispose, ref, watch } from "vue";
import type { Component } from "vue";
import { createI18n } from "vue-i18n";

import UApp from "@nuxt/ui/components/App.vue";
import UFormField from "@nuxt/ui/components/FormField.vue";
import Input from "@nuxt/ui/components/Input.vue";

import ChoiceSelect from "../../app/components/ChoiceSelect.vue";
import sheet from "./field-words-harness.css?inline";

// Where a field's words stand and how a running sentence breaks (`docs/components.md`, "Forms" and
// "Choosing a value"; `docs/design.md`, "Fonts"): three fields side by side, one bare, one with a
// description and one with a description and an error; a select whose choices carry a line under
// their label, two of them of one label; and a narrow box of Korean words and of one unbroken
// string. The page stands outside Nuxt, so it wires itself as a host's page is wired.

// The input is generic over its value, which a render function cannot name, so it is drawn as a plain
// component.
const UInput = Input as unknown as Component;

const WORDS = { common: { placeholder: { search: "Search" }, status: { no_match: "No match", no_choices: "No choices" } } };

Object.assign(globalThis, { watch, nextTick, onScopeDispose, useRouter: () => ({ options: {}, beforeEach: () => undefined }) });

const ROLES = [
  { label: "Coder", value: "coder", description: "Writes and changes the code a work item asks for, in its own checkout" },
  { label: "Reviewer", value: "reviewer-a", description: "First team" },
  { label: "Reviewer", value: "reviewer-b", description: "Second team, a line long enough to run past the list's width" }
];

// Korean words in a narrow box, written as escapes: two words of four syllables each.
const KOREAN = "\uac00\ub098\ub2e4\ub77c \ub9c8\ubc14\uc0ac\uc544 \uc790\ucc28\uce74\ud0c0";

const Page = defineComponent(() => {
  const role = ref("coder");

  return () =>
    h(UApp, null, () => [
      h("div", { id: "row", class: "grid grid-cols-3 gap-4 p-4" }, [
        h(UFormField, { id: "bare", label: "Name" }, () => h(UInput, { class: "w-full" })),
        h(UFormField, { id: "described", label: "Model", description: "Left empty, the role's own agent takes it." }, () => h(UInput, { class: "w-full" })),
        h(UFormField, { id: "failed", label: "Key", description: "Lower-case letters only.", error: "Use lower-case letters." }, () => h(UInput, { class: "w-full" }))
      ]),
      h("div", { class: "p-4" }, [
        h(ChoiceSelect, { id: "roles", items: ROLES, valueKey: "value", modelValue: role.value, "onUpdate:modelValue": (value: string) => (role.value = value), class: "w-48" })
      ]),
      h("p", { id: "korean", lang: "ko", class: "w-24 text-base" }, KOREAN),
      h("p", { id: "unbroken", class: "w-24 text-base" }, "an-address-with-no-space-in-it-at-all")
    ]);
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

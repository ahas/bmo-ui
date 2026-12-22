import ui from "@nuxt/ui/vue-plugin";
import { createApp, defineComponent, h, ref, shallowRef } from "vue";
import { createI18n } from "vue-i18n";

import UApp from "@nuxt/ui/components/App.vue";
import UButton from "@nuxt/ui/components/Button.vue";
import UInputDate from "@nuxt/ui/components/InputDate.vue";
import UPopover from "@nuxt/ui/components/Popover.vue";

import SettingsDialog from "../../app/components/SettingsDialog.vue";
import { useOpenedWith } from "../../app/domain/form-save";
import { layerCount } from "../../app/domain/layers";
import { watchInputModality } from "../../app/domain/modality";
import { watchOverlays } from "../../app/domain/overlays";
import { TOOLTIP_PROVIDER } from "../../app/domain/tooltip";
import sheet from "./harness.css?inline";

import type { InputDateProps } from "@nuxt/ui";

// A form's dialog closed with and without a change (`docs/components.md`, "Forms" and "Floating
// things"): the button that opens it, the dialog with one text box, a date field, a picker floating
// over the dialog and a save, and the page's floating things found by the overlays module as a host's
// are. The box's text is the form's data, which lands only once the test hands it over (`land`), after
// the dialog opened, and the form hands its values to the opened-with snapshot. The page stands outside
// Nuxt, so it wires itself as a host's page is wired: the library's app root holding the boundary's
// tooltip setting, the page's own mark of which hand last moved the focus, and the words handed over
// here.

const WORDS = {
  common: {
    action: { cancel: "Cancel", close: "Close", discard: "Discard", save: "Save" },
    title: { discard_changes: "Discard unsaved changes?" }
  }
};

// The layer's code reaches the framework's router without importing it, since Nuxt binds it in a
// host; a page with no pages hands over one that keeps no history of its own, as the framework's
// small router does.
Object.assign(globalThis, { useRouter: () => ({ options: {}, beforeEach: () => undefined }) });

const text = ref("");
// The day the request names, chosen in the component library's own field.
const day = shallowRef<InputDateProps<boolean>["modelValue"]>(undefined);

const Page = defineComponent(() => {
  const open = ref(false);
  const opened = useOpenedWith(() => ({ reason: text.value, day: day.value }), { open });

  return () =>
    h(UApp, { tooltip: TOOLTIP_PROVIDER }, () => [
      h(UButton, { label: "Open request", "data-open": "", onClick: () => (open.value = true) }),
      h(
        SettingsDialog,
        {
          open: open.value,
          "onUpdate:open": (standing: boolean) => {
            open.value = standing;
            if (!standing) {
              text.value = "";
              day.value = undefined;
            }
          },
          title: "Request",
          dirty: opened
        },
        {
          default: () => [
            h("textarea", { "data-reason": "", value: text.value, onInput: (event: Event) => (text.value = (event.target as HTMLTextAreaElement).value) }),
            h(UInputDate, { "data-day": "", modelValue: day.value, "onUpdate:modelValue": (value: InputDateProps<boolean>["modelValue"]) => (day.value = value) }),
            h(UPopover, null, {
              default: () => h(UButton, { label: "Pick a length", "data-pick": "" }),
              content: () => h(UButton, { label: "Half day", "data-half": "" })
            })
          ],
          // The save keeps the dialog standing, so what it leaves is read by the next close.
          footer: () => h(UButton, { label: "Save", "data-save": "", onClick: () => void opened.take() })
        }
      )
    ]);
});

const style = document.createElement("style");

style.textContent = sheet;
document.head.append(style);

watchInputModality(document);

createApp(Page)
  .use(createI18n({ legacy: false, locale: "en", messages: { en: WORDS }, missingWarn: false, fallbackWarn: false }))
  .use(ui)
  .mount("#page");

watchOverlays();

// The form's data landing from its read.
function land(reason: string): void {
  text.value = reason;
}

Object.assign(window, { layerCount, land });

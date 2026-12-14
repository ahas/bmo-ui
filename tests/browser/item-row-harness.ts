import ui from "@nuxt/ui/vue-plugin";
import { createApp, defineComponent, h, ref } from "vue";

import UApp from "@nuxt/ui/components/App.vue";
import UBadge from "@nuxt/ui/components/Badge.vue";
import UIcon from "@nuxt/ui/components/Icon.vue";

import IconButton from "../../app/components/IconButton.vue";
import ItemRow from "../../app/components/ItemRow.vue";
import ItemRowSkeleton from "../../app/components/ItemRowSkeleton.vue";
import sheet from "./item-row-harness.css?inline";

// Three items of a list: one holding chips alone, one holding every part a host hands a row, its title longer than
// any screen, and a placeholder. The row is told it is narrow where the window is, as a host tells it.

Object.assign(useAppConfig(), { bmoUi: { locale: "en" } });

const pressed: string[] = [];
const waiting = ref(false);

Object.assign(window, { pressed, wait: (on: boolean) => (waiting.value = on) });

const chips = () => [h(UBadge, { color: "neutral", variant: "subtle", size: "sm" }, () => "Open")];
const open = (id: number | string) => pressed.push(`open:${id}`);

const Page = defineComponent(() => {
  const narrow = window.innerWidth < 640;

  return () =>
    h(UApp, null, () =>
      h("div", { class: "flex flex-col gap-1 p-3" }, [
        h(ItemRow, { id: 12, title: "Plan the week", narrow, "data-todo-id": 12, onOpen: open }, { chips }),
        h(
          ItemRow,
          { id: 4821, title: `Read the report ${"and-answer-".repeat(20)}`, narrow, "data-todo-id": 4821, onOpen: open },
          {
            lead: () => h(UIcon, { name: "i-material-symbols-radio-button-unchecked", class: "mt-0.5 size-4 text-muted" }),
            actions: () => h(IconButton, { id: "remove", icon: "i-material-symbols-close", size: "sm", label: "Remove", onClick: () => pressed.push("remove") }),
            lines: () => (waiting.value ? [h("p", { key: "waits", class: "pt-1 text-sm text-muted", "data-waits": "" }, "Waiting for the report.")] : []),
            chips
          }
        ),
        h(ItemRowSkeleton, { narrow, id: "placeholder" })
      ])
    );
});

const style = document.createElement("style");

style.textContent = sheet;
document.head.append(style);

createApp(Page).use(ui).mount("#page");

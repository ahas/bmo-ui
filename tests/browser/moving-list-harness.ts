import { createApp, h, ref } from "vue";

import MovingList from "../../app/components/MovingList.vue";

import sheet from "./harness.css?inline";

// Folders of rows as a side list draws them, a long one, a short one and a long one. A head carries a green
// strip at its left and a row a red one beside it, so a frame shows at which heights each was drawn. A head's
// strip ends 4px above its foot, so two heads standing one on the other still read apart.

const ROWS: Record<string, number> = { a: 12, b: 3, c: 12 };

const open = ref<Record<string, boolean>>({ a: true, b: true, c: true });

const strip = (left: number, colour: string, short = 0) => h("i", { style: `position:absolute;top:0;bottom:${short}px;left:${left}px;width:20px;background:${colour}` });

const items = () =>
  Object.entries(ROWS).flatMap(([folder, count]) => [
    h("div", { key: folder, class: "relative h-10 ps-20", "data-head": folder }, [strip(0, "rgb(0,160,0)", 4), `Folder ${folder}`]),
    ...(open.value[folder]
      ? Array.from({ length: count }, (_, row) =>
          h("div", { key: folder + row, class: "relative h-8 ps-20", "data-row": folder }, [strip(40, "rgb(200,0,0)"), `Screen ${folder} ${row}`])
        )
      : [])
  ]);

Object.assign(window, {
  fold: (folder: string, shut: boolean) => (open.value = { ...open.value, [folder]: !shut })
});

const style = document.createElement("style");
style.textContent = sheet;
document.head.append(style);

createApp({
  render: () =>
    h("div", { style: "width:300px;height:1100px", class: "overflow-y-auto" }, [
      h(MovingList, { tag: "div", filling: "unfolds", folding: "together", class: "flex flex-col" }, { default: items })
    ])
}).mount("#page");

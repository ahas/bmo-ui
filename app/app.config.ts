// The layer's own module, named by its path: the `#shared` alias is read against the host that
// extends the layer.
import { DEFAULT_THEME } from "../shared/themes";

// What every menu dropped from a button or a pointer stands as: as wide as its longest item, but at
// most the screen less a gutter each side, its items scrolling sideways together past that. The width
// is the content's own rather than a floor of "fit": a floor always beats a ceiling, and a list held
// only by a floor runs off a phone. It is said whole, class and all, since the stylesheet is built
// from the words written here.
// An item's trailing column — a check, a key, a submenu's arrow — is drawn on every row whether it
// holds one or not, and an empty one still costs the row its gap, so it stands only where it holds
// something; the marks it holds stand on the 4px grid apart.
function menu() {
  return {
    content: `w-max max-w-[calc(100vw-1rem)] min-w-0 ${GROWS}`,
    viewport: "overflow-x-auto",
    group: "w-max min-w-full",
    itemTrailing: "empty:hidden gap-2",
    itemLabel: "text-clip whitespace-nowrap",
    itemDescription: "text-clip whitespace-nowrap"
  };
}

// What every list dropped for a value stands as, its width said by the caller. A choice's label and
// the line under it each stay on one line, cut at its end as the library cuts them, which is what the
// cut line's tooltip finds. The trailing column takes room only where it holds a check.
function valueList(width: string) {
  return {
    content: `${width} ${GROWS}`,
    itemTrailing: "empty:hidden gap-2"
  };
}

// A select's list is no narrower than its control and widens to its longest choice up to a limit
// (`docs/components.md`, "Choosing a value"). Each is written whole, since the stylesheet is built
// from the words written here and the two selects name their control's width differently.
const SELECT_WIDTH = "w-max max-w-[min(20rem,calc(100vw-1rem))] min-w-[min(var(--reka-select-trigger-width),calc(100vw-1rem))]";
const SELECT_MENU_WIDTH = "w-max max-w-[min(20rem,calc(100vw-1rem))] min-w-[min(var(--reka-combobox-trigger-width),calc(100vw-1rem))]";

// What every list dropped from a control stands its rows on at each size: the 4px grid (`docs/design.md`,
// "Lists"). The library pads a row and a group's label 6px in and spaces their parts 6px apart at the
// small and medium sizes, and pads an empty list's words 10px in; each is taken to 8px, as its large
// sizes already stand. Every other size already stands on the grid.
const ROWS_ON_THE_GRID = {
  sm: { label: "p-2 gap-2", item: "p-2 gap-2", empty: "p-2" },
  md: { label: "p-2 gap-2", item: "p-2 gap-2", empty: "p-2" }
};

// A menu's rows may also show a shortcut, whose keys the library sets 2px apart below its large size;
// they are taken to 4px, as its large sizes already stand.
const KEYED_ROWS_ON_THE_GRID = {
  xs: { itemTrailingKbds: "gap-1" },
  sm: { ...ROWS_ON_THE_GRID.sm, itemTrailingKbds: "gap-1" },
  md: { ...ROWS_ON_THE_GRID.md, itemTrailingKbds: "gap-1" }
};

// How the library's own floating things and folding regions come and go, on the layer's motion
// tokens (`docs/design.md`, "Motion"). The library's movements themselves are kept, since each
// already says where the thing came from: a menu, a list or a tooltip grows out of the control it
// stands beside, a sheet slides from its edge, a region opens downward from its heading. Only how
// long each takes and how it eases is the layer's, named by kind of movement, so the same kind is the
// same length on every component. Each is written whole, class and all, since the stylesheet is built
// from the words written here.
const GROWS =
  "data-[state=open]:animate-[scale-in_var(--bmo-motion-quick)_var(--bmo-ease-enter)] data-[state=closed]:animate-[scale-out_var(--bmo-motion-quick)_var(--bmo-ease-exit)]";
const GROWS_AFTER_DELAY =
  "data-[state=delayed-open]:animate-[scale-in_var(--bmo-motion-quick)_var(--bmo-ease-enter)] data-[state=closed]:animate-[scale-out_var(--bmo-motion-quick)_var(--bmo-ease-exit)]";
const UNFOLDS =
  "data-[state=open]:animate-[collapsible-down_var(--bmo-motion-unfold)_var(--bmo-ease-enter)] data-[state=closed]:animate-[collapsible-up_var(--bmo-motion-unfold)_var(--bmo-ease-exit)]";
const SHADES =
  "data-[state=open]:animate-[fade-in_var(--bmo-motion-pop)_var(--bmo-ease-enter)] data-[state=closed]:animate-[fade-out_var(--bmo-motion-pop)_var(--bmo-ease-exit)]";

export default defineAppConfig({
  ui: {
    // The marks the library draws on its own components, in the one icon set the layer uses.
    icons: {
      arrowDown: "i-material-symbols-arrow-downward",
      arrowLeft: "i-material-symbols-arrow-back",
      arrowRight: "i-material-symbols-arrow-forward",
      arrowUp: "i-material-symbols-arrow-upward",
      caution: "i-material-symbols-error-outline",
      check: "i-material-symbols-check",
      chevronDoubleLeft: "i-material-symbols-keyboard-double-arrow-left",
      chevronDoubleRight: "i-material-symbols-keyboard-double-arrow-right",
      chevronDown: "i-material-symbols-keyboard-arrow-down",
      chevronLeft: "i-material-symbols-chevron-left",
      chevronRight: "i-material-symbols-chevron-right",
      chevronUp: "i-material-symbols-keyboard-arrow-up",
      close: "i-material-symbols-close",
      copy: "i-material-symbols-content-copy-outline",
      copyCheck: "i-material-symbols-library-add-check-outline",
      dark: "i-material-symbols-dark-mode-outline",
      drag: "i-material-symbols-drag-indicator",
      edit: "i-material-symbols-edit-outline",
      ellipsis: "i-material-symbols-more-horiz",
      error: "i-material-symbols-cancel-outline",
      external: "i-material-symbols-arrow-outward",
      eye: "i-material-symbols-visibility-outline",
      eyeOff: "i-material-symbols-visibility-off-outline",
      file: "i-material-symbols-draft-outline",
      folder: "i-material-symbols-folder-outline",
      folderOpen: "i-material-symbols-folder-open-outline",
      hash: "i-material-symbols-tag",
      info: "i-material-symbols-info-outline",
      light: "i-material-symbols-light-mode-outline",
      loading: "i-material-symbols-progress-activity",
      menu: "i-material-symbols-menu",
      minus: "i-material-symbols-remove",
      panelClose: "i-material-symbols-left-panel-close-outline",
      panelOpen: "i-material-symbols-left-panel-open-outline",
      plus: "i-material-symbols-add",
      reload: "i-material-symbols-refresh",
      search: "i-material-symbols-search",
      stop: "i-material-symbols-stop-outline",
      star: "i-material-symbols-star-outline",
      success: "i-material-symbols-check-circle-outline",
      system: "i-material-symbols-desktop-windows-outline",
      tip: "i-material-symbols-lightbulb-outline",
      trash: "i-material-symbols-delete-outline",
      upload: "i-material-symbols-upload",
      warning: "i-material-symbols-warning-outline"
    },
    // The library's own colours are the default theme's; a host states its reader's theme over them
    // in the page's head (`docs/design.md`, "Both on the page").
    colors: {
      primary: DEFAULT_THEME.accent,
      neutral: DEFAULT_THEME.neutral
    },
    // Nothing is drawn under 14px, so the small avatars' initial and the two small badge sizes keep
    // their tight boxes and take the caption size.
    avatar: {
      variants: {
        size: {
          "3xs": { root: "size-4 text-sm/4" },
          "2xs": { root: "size-5 text-sm/5" }
        }
      }
    },
    // Every badge carries the class that darkens its colours in the light mode (the layer's
    // stylesheet), so its words read at 4.5:1 whatever shape and colour it is given.
    badge: {
      slots: {
        base: "badge-ink"
      },
      variants: {
        size: {
          xs: { base: "text-sm/4 px-1 py-0 gap-1 rounded-sm" },
          sm: { base: "text-sm/4 px-1.5 py-0.5 gap-1 rounded-sm" }
        }
      }
    },
    // A soft or subtle alert draws its words in its colour on its own tint, the way a badge does, so
    // it carries the same class, and its description is drawn at its full colour rather than the
    // library's nine tenths, which falls under 4.5:1 on the muted and elevated surfaces. It is said as
    // a compound variant: the library's own shapes are bare strings, and a slot object laid over a
    // bare string is not merged into it.
    alert: {
      compoundVariants: [{ variant: ["soft", "subtle"], class: { root: "badge-ink", description: "opacity-100" } }]
    },
    // A tooltip's words are drawn under the floor by default, and they are the only words that say
    // what an icon button does. They take the caption size in the box the library already gave
    // them, tightened to that box's own line so the tooltip keeps its height.
    tooltip: {
      slots: {
        content: `text-sm/4 ${GROWS_AFTER_DELAY}`
      }
    },
    // The marker under the chosen tab moves to the next one as a thing changing state where it stands.
    // A tab stands in a strip that scrolls sideways and cuts whatever reaches past it, so its focus
    // ring is drawn inside its own edge (the layer's stylesheet, `focus-inset`).
    tabs: {
      slots: {
        trigger: "focus-inset",
        indicator: "duration-(--bmo-motion-quick) ease-(--bmo-ease-move)"
      }
    },
    collapsible: {
      slots: {
        content: UNFOLDS
      }
    },
    // A group of a vertical navigation menu opens under its heading the way any folded region does.
    navigationMenu: {
      compoundVariants: [{ orientation: "vertical", collapsed: false, class: { content: UNFOLDS } }]
    },
    // A key's name on a shortcut hint is drawn at three sizes the library names in pixels, under
    // the floor and out of reach of the stylesheet's own step, so each takes the caption size in
    // the box it already had.
    kbd: {
      variants: {
        size: {
          sm: "h-4 min-w-[16px] text-sm/4",
          md: "h-5 min-w-[20px] text-sm/5",
          lg: "h-6 min-w-[24px] text-sm/6"
        }
      }
    },
    // A checkbox is pressed like a button and has to answer like one, and the library leaves both the
    // box and the words beside it the page's own cursor and one colour whether a pointer is over them
    // or not. Every checkbox takes the hand and lightens under the pointer and again under the press.
    // It lightens rather than taking a background: a checked box is filled edge to edge by its own
    // mark, and a colour laid behind that would never be seen.
    checkbox: {
      slots: {
        base: "enabled:cursor-pointer enabled:hover:opacity-80 enabled:active:opacity-60",
        label: "cursor-pointer"
      }
    },
    // A switch is pressed like a button and has to answer like one: the library leaves it the page's
    // own cursor and the one track colour whether a pointer is over it or not, so hovering one says
    // nothing back. Every switch takes the hand and lightens its track under the pointer and again
    // under the press, whichever side it stands on and whatever colour it carries. Its label is drawn
    // under the floor at the two small sizes, and takes the caption size instead.
    switch: {
      slots: {
        base: "enabled:cursor-pointer enabled:hover:opacity-80 enabled:active:opacity-60"
      },
      variants: {
        size: {
          xs: { wrapper: "text-sm" },
          sm: { wrapper: "text-sm" }
        }
      }
    },
    // The sidebar stands beside the panels and is held to the same floor for the same reason: it is a
    // column of the shell and takes the shell's height by standing in it, so a floor of its own only
    // makes it taller than the shell whenever the shell is shorter than the window, and what goes over
    // the edge is the foot of it.
    dashboardSidebar: {
      slots: {
        root: "min-h-0"
      }
    },
    // The column width is what the content itself stands at; the container's own side room is added
    // outside it at each width, so text never reads narrower than the column because the container
    // that holds it pads itself. The room is said as a variable of the container's own,
    // `--bmo-inset`, which the panel's width rule below adds to the column for whatever it holds.
    container: {
      base: "[--bmo-inset:2rem] sm:[--bmo-inset:3rem] lg:[--bmo-inset:4rem] max-w-[calc(var(--ui-container)+var(--bmo-inset))]"
    },
    // A select's list is no narrower than its control and widens to its longest choice, and an input
    // menu's is its field's own width, the library's, since a list narrowing as the field is written
    // in would jump (`docs/components.md`, "Choosing a value"). A menu dropped from a button or a
    // pointer is its content's own width, never narrower than its longest item nor wider than the
    // screen, its items scrolling sideways together past that: the button says nothing of the menu's
    // content, and the library's own fixed minimum leaves a short menu standing half empty, so it is
    // taken back to none. Every list that drops from a control is held to one of these here, so a list
    // written later cannot be the one that forgot.
    // A select's own list stands as a popper, and its growing is said on that position rather than on
    // the list itself, so the layer's timing is said there too.
    select: {
      slots: valueList(SELECT_WIDTH),
      variants: { position: { popper: { content: GROWS } }, size: ROWS_ON_THE_GRID }
    },
    // A select menu's search field is drawn with no edge of its own, so its focus is said by the
    // elevated background a field with no edge takes. It, the empty list's words and the entry offering
    // a new value, the one label standing straight in its row, fill the list without widening it.
    selectMenu: {
      slots: {
        ...valueList(SELECT_MENU_WIDTH),
        input: "w-0 min-w-full border-b border-default has-[input:focus]:bg-elevated",
        empty: "w-0 min-w-full",
        itemLabel: "[[data-slot=item]>&]:w-0 [[data-slot=item]>&]:grow"
      },
      variants: { position: { popper: { content: GROWS } }, size: ROWS_ON_THE_GRID }
    },
    inputMenu: { slots: valueList("max-w-[calc(100vw-1rem)]"), variants: { size: ROWS_ON_THE_GRID } },
    dropdownMenu: { slots: menu(), variants: { size: KEYED_ROWS_ON_THE_GRID } },
    contextMenu: { slots: menu(), variants: { size: KEYED_ROWS_ON_THE_GRID } },
    // A field's words stand under its control (`docs/components.md`, "Forms"): the description the
    // library draws between the label and the control is drawn after the control instead, 8px under
    // it as the help and the error already stand, so fields side by side start their controls on one
    // line whether each carries a description or not. While the field's error stands it takes the
    // description's place, and the description is not drawn. The label's block is opened out into the
    // field's column so the description can be ordered after the control; a field whose label stands
    // beside its control keeps the library's own row. The error is found as the field's own, a child of
    // its control's box, so a field nested in another hides only its own description.
    formField: {
      slots: {
        root: "group/field",
        description: "group-has-[>div>[data-slot=error]]/field:hidden"
      },
      variants: {
        orientation: {
          vertical: {
            root: "flex flex-col",
            wrapper: "contents",
            description: "order-last mt-2"
          }
        }
      }
    },
    // A dialog stands in the part of the screen that can be seen. On a phone the keyboard covers the
    // foot of the window while a field in the dialog is being written in, and a dialog centred on the
    // whole window puts its field and its buttons behind the keys; centred on what is visible, it
    // stays above them. What is visible leaves out the bars a phone lays over its own page, so a tall
    // dialog stands clear of the status bar and the gesture bar alike.
    //
    // It comes and goes by the layer's own movement rather than the library's, which grows every
    // dialog out of its own middle: here it grows out of the control pressed to open it, and only
    // fades where nothing was (the dialog-origin module).
    //
    // A dialog is one unit and keeps one padding inside it: its head, body and foot each keep the
    // library's narrow padding at every width, where the library widens the sides of all three and the
    // top and bottom of the body alone on a wider screen.
    //
    // Its close stands in the head's own row, at its end, so the row's centring puts it on the
    // title's centre line, or on the centre of the title and its description taken as one block. The
    // library holds it to the dialog's corner instead, where it stands below a one-line title's
    // centre and a long title runs under it; here the title's block takes what the row leaves and
    // wraps before the close, 8px clear of it on the 4px grid where the library leaves 6px.
    modal: {
      slots: {
        header: "sm:p-4 gap-2",
        wrapper: "min-w-0 flex-1",
        close: "static ms-auto shrink-0",
        body: "sm:p-4",
        footer: "sm:p-4"
      },
      variants: {
        transition: {
          true: {
            overlay: SHADES,
            content: "data-[state=open]:animate-[bmo-dialog-in_var(--bmo-motion-pop)_var(--bmo-ease-enter)] data-[state=closed]:animate-[bmo-dialog-out_var(--bmo-motion-pop)_var(--bmo-ease-exit)]"
          }
        }
      },
      compoundVariants: [
        // A dialog that fills the screen stands and goes at once: its final shape is the screen
        // itself, so any size it passes through on the way is a shape that fits nothing.
        {
          transition: true,
          fullscreen: true,
          class: {
            overlay: "data-[state=open]:animate-none data-[state=closed]:animate-none",
            content: "data-[state=open]:animate-none data-[state=closed]:animate-none"
          }
        },
        {
          scrollable: false,
          fullscreen: false,
          class: {
            content:
              "top-[calc(var(--bmo-screen-top)+var(--bmo-safe-top)+(var(--bmo-screen)-var(--bmo-safe-top)-var(--bmo-safe-bottom))/2)] max-h-[calc(var(--bmo-screen)-var(--bmo-safe-top)-var(--bmo-safe-bottom)-2rem)] sm:max-h-[calc(var(--bmo-screen)-var(--bmo-safe-top)-var(--bmo-safe-bottom)-4rem)]"
          }
        }
      ]
    },
    // A sheet that reaches the foot of the screen keeps what it holds above a phone's gesture bar: the
    // room the bar takes is added inside the sheet's own box, under whatever padding its content
    // keeps, so its colour still runs to the edge while its last line stands as far from the bar as
    // every other sheet's does. A narrow screen's sidebar is one of these drawers, so it is held too.
    drawer: {
      compoundVariants: [{ direction: ["bottom", "left", "right"], class: { content: "pb-(--bmo-safe-bottom)" } }]
    },
    slideover: {
      variants: {
        transition: {
          true: { overlay: SHADES }
        }
      },
      compoundVariants: [
        { side: ["bottom", "left", "right"], class: { content: "pb-(--bmo-safe-bottom)" } },
        {
          transition: true,
          side: "top",
          class: {
            content:
              "data-[state=open]:animate-[slide-in-from-top_var(--bmo-motion-pop)_var(--bmo-ease-enter)] data-[state=closed]:animate-[slide-out-to-top_var(--bmo-motion-pop)_var(--bmo-ease-exit)]"
          }
        },
        {
          transition: true,
          side: "right",
          class: {
            content:
              "data-[state=open]:animate-[slide-in-from-right_var(--bmo-motion-pop)_var(--bmo-ease-enter)] data-[state=closed]:animate-[slide-out-to-right_var(--bmo-motion-pop)_var(--bmo-ease-exit)]"
          }
        },
        {
          transition: true,
          side: "bottom",
          class: {
            content:
              "data-[state=open]:animate-[slide-in-from-bottom_var(--bmo-motion-pop)_var(--bmo-ease-enter)] data-[state=closed]:animate-[slide-out-to-bottom_var(--bmo-motion-pop)_var(--bmo-ease-exit)]"
          }
        },
        {
          transition: true,
          side: "left",
          class: {
            content:
              "data-[state=open]:animate-[slide-in-from-left_var(--bmo-motion-pop)_var(--bmo-ease-enter)] data-[state=closed]:animate-[slide-out-to-left_var(--bmo-motion-pop)_var(--bmo-ease-exit)]"
          }
        }
      ]
    },
    dashboardPanel: {
      slots: {
        // A panel takes the height it is given and no more. On its own a panel asks for a whole
        // screen of height as its floor, which is right where the panel is the whole screen and wrong
        // where strips standing over every screen take their own height out of the column first: a
        // panel that still insists on a full screen is that much taller than the room left for it.
        // The shell clips rather than scrolls, so what would go over the edge is the foot of the
        // panel, where its box to write in stands. The floor is lifted so the panel shrinks to its
        // share.
        root: "min-h-0",
        // Every screen's content stands in the one reading width, `--ui-container` in the layer's
        // stylesheet, centred in whatever is left over (`docs/design.md`, "Width"). It is set on the
        // panel every screen is built out of rather than on each screen, so a screen added later
        // stands the same width without being told, and the width cannot drift into as many values
        // as there are screens. A screen that must be wider says so on its own panel.
        //
        // A thing it holds that pads its own sides — a container — says how much in `--bmo-inset`,
        // and stands that much wider, so its content still reads at the reading width.
        //
        // What carries the width is what the panel holds, not the panel's body itself: the body is
        // the box that scrolls, and a scroll box narrowed to the column puts its scrollbar beside the
        // text instead of at the edge of the window. So the box stays as wide as the screen and each
        // thing standing in it is what stops at the column.
        //
        // The room the content stands in is written here too, and the foot of it is the point: a
        // screen whose last row ends exactly where the scroll ends reads as cut off rather than
        // finished. It is the same room on all four sides, so there is one pair of numbers and not a
        // bottom of its own. A screen may still stand its content flush by saying so, where something
        // stands at the foot below this box.
        body: "p-4 sm:p-6 [&>*]:mx-auto [&>*]:w-full [&>*]:max-w-[calc(var(--ui-container)+var(--bmo-inset,0px))]"
      }
    },
    popover: {
      slots: {
        // A popover is drawn beside what opened it and grows to whatever it was given, so a panel
        // that runs long would run straight off the bottom of a phone and its tail could not be
        // reached at all. The room it actually has is worked out for it before it is drawn: the
        // popper publishes the height and the width left between the thing that opened it and the
        // edge of the window, and taking the ceiling from there means nothing measures the window for
        // itself and no panel is held to a number that stops being true the moment its trigger
        // moves. Past that ceiling the panel scrolls, by wheel or by finger, and the scroll stops at
        // its own edge instead of carrying on into the page behind it.
        //
        // It is said here rather than on each popover for the reason the column width is: a popover
        // written later cannot be the one that forgot. What a popover says about its own width is
        // untouched — where there is room the shape it was given stands, and the ceiling binds only
        // where there is not.
        content: `max-h-(--reka-popover-content-available-height) max-w-(--reka-popover-content-available-width) overflow-y-auto overscroll-contain ${GROWS}`
      }
    },
    // The bar every message box is written in wears its focus on the bar itself (the layer's
    // stylesheet, `focus-bar`).
    chatPrompt: {
      slots: {
        root: "focus-bar"
      }
    },
    textarea: {
      slots: {
        // A box to write in stands the width of what holds it, wherever it stands. On its own a
        // textarea is an inline thing that takes the width of a couple of dozen letters, so in a
        // plain block it comes out narrower than the fields above and below it, while in a column of
        // flexed boxes it is stretched to the full width by its parent. That is one control reading
        // two ways for a reason nobody looking at the screen can see, so it is settled here, once.
        root: "w-full"
      }
    }
  },
  // How figures and times are written and where services are relayed, the host's to state
  // (`docs/boundary.md`, "What the host owes"). Nothing is set here, so each default stands until the
  // host states a value: the runtime's own zone and locale, dayjs's built-in locale for the words of a
  // date, and the root for the relay.
  bmoUi: {} as {
    // An IANA zone name every time is shown in.
    zone?: string;
    // A BCP 47 tag figures are written in and letter case is folded in.
    locale?: string;
    // The name of a dayjs locale the host has loaded.
    dateLocale?: string;
    // The path, from the app's base path, every service a console bundle calls is relayed under
    // (`docs/console-bundles.md`).
    relayBase?: string;
    // The version of the console a reader uses, as its deployment names it; none where the host states none.
    consoleVersion?: string;
  }
});

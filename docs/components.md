# Components and behaviours

What the layer's shared components and behaviours do. Each supplies the mechanism and a safe
default; a screen supplies what it holds and what a press means there. Every export is listed in
`docs/boundary.md`.

## A line longer than its box

- **A line longer than its box is not cut but slides** (`MarqueeLine`). It runs to its end and back
  to its start, pausing briefly at each end so both its head and its tail are read. What slides is
  one copy of the words — nothing is duplicated to make it move — so the line is still selected,
  copied and read by a screen reader as the one sentence it is.
- **Only a line of words slides; a time does not.** What sliding buys is the tail that would have
  been cut, which is worth it only where there are unread words. A time is read at a glance, and a
  line of a time alone breaks between its date and its clock where room is short. A line where a time
  stands between words slides as it is, since what is cut there is the words after it.
- **A line that fits does not move** and is clipped with an ellipsis as any line is. The measuring
  keeps watching the box's width and the line's words: narrowing starts the slide, widening stops
  it on the spot. A line redrawn every second does not return to its start on redraw; only its
  distance and duration change, so a slide already going continues.
- **The speed is the same on every line,** so many pixels a second (the marquee module states it),
  so a long line takes longer rather than moving faster. While a pointer rests on it, and while the
  keyboard's focus is in its box, it stands still. Where the reader asked for less movement nothing
  slides on its own and the box is pushed by hand instead; a vertical sweep over it still scrolls the
  screen, and only a sideways one pushes the line.

## Count badges

- **A count standing as a badge beside a label is one small pill everywhere,** stated once in the
  numbers module as `COUNT_BADGE`.
  - The caption size, 14px, in normal weight and tabular figures, on a 16px line with no room above
    or below it, so the pill stands inside the label's line and on its middle.
  - A tint of its colour under the colour's own words, never the colour filled solid: the primary
    colour where it is news to the reader, neutral where it only says how many.
  - Its ends round whole, and it is at least as wide as it is tall.
  - Its number turns as it changes (the Motion section of `docs/design.md`).

## Moving lists

- **A list whose items come, go and change places while it is read is a `MovingList`,** each item
  keyed by its own lasting id. How it moves is the Motion section of `docs/design.md`; the
  moving-list module holds it.
- **The list chooses how it fills.** By default it is a list read a page at a time: items put at its
  end with nothing standing after them, a page read in or the next one, stand at once, and only an
  item put before or between items already standing unfolds. A list whose every item is an arrival
  of its own says its filling unfolds, and then every item that comes unfolds, one put at its end
  included. The moving-list module's `MOVING_LIST` is the first and `UNFOLDING_LIST` the second, for
  a list the component library draws itself.
- **The list chooses how neighbours fold.** By default each item folds by its own box. A list whose
  items open and shut under a heading says its folding is together, and the neighbouring items of one
  change then fold as one piece (`docs/design.md`, "Motion").
- **Its axis is its own layout's.** A list laid out as a flex row, forward or reversed, folds and
  unfolds its items' width, inline padding and inline border, and its items close up over the
  list's gap or the overlap its items' negative margins draw. Every other list folds and unfolds its
  items' height, block padding and block border, as a column. The list names nothing more than its
  classes to choose its axis.
- **An item is the box that folds.** What it shows is laid out at its full size inside it and only
  clipped, so an item holding a picture, a face or a fixed box keeps that box's own size and the
  item around it changes.

## Sortable lists

- **A list a person puts in order is a `SortableList`,** each item keyed by its own lasting id and carried by the
  drag handle at its left (`SortableHandle`); the list says nothing of what an order means and only answers each
  move, from where to where in the items it was handed, for its host to save. It is a `MovingList` too, so an item
  that comes, goes or changes place for any other reason moves as a moving list's item does, and it chooses its
  filling and folding as one does.
- **The handle.** It stands compact: a 16px mark in a 24px box, the least a finger presses, so a row keeps the
  density it has without one. Its name says which item it carries, and its tooltip says that name. It takes a
  ground on hover and a deeper one from the moment it is pressed until its item is set down. A list draws
  it at each item's left by itself; a host whose rows lay the handle out their own way (a column of its own, the
  top line of a tall row) draws the item whole and stands the list's `SortableHandle` where it wants it. The same
  handle with no item to carry stands as the empty room one would take, so the words of a row that never moves,
  inside the list or under it, start on the same line as the others.
- **What moves and among what.** By default every item moves among all the others. A host may say an item never
  moves: it stands no handle, only its room, it is never a landing place and it never slides. A host may also put
  the items in groups: an item lands only among its own group. The items that move stand together, each group
  in one run; an item that never moves stands before or after them, never between two that move.
- **Joining one item to another.** A host may also say which items the carried one may be let go on, whatever their
  group and whether they move, and takes the join. The carried item is over such an item while its middle stands in
  the middle half of that item's box as it lifted: that item does not step aside and is outlined, as the carried one
  is. It is passed, and slides like any other that moves in the carried one's group, only once the carried middle is
  through the whole of that half. Without both the host's say and its taking the join, nothing is joined.
- **Picking an item up.** A mouse or a pen picks it up once a press on its handle has travelled a few pixels, so a
  press let go where it went down moves nothing. A finger picks it up by the interface's one long press on the
  handle (`useLongPress`): a finger that slides away or lifts before the hold fires moves nothing. The item lifts
  where it stands, a shadow under it and nothing scaled, and follows the pointer, never past the list's two ends;
  its own place is left an empty gap of its height.
- **The others make room.** While the pointer travels, the items it passes slide all at once, the same length,
  each as far as the lifted item and the space after it, so the gap stands where the item would land; nothing
  jumps. An item that may be joined holds its place until it is passed. Where it would land is read from the boxes
  as they stood when it lifted and how far the list has scrolled since, so a row whose size the browser settles late
  is never measured twice.
- **Letting go.** Let go over the list, the item settles into the gap, the list stands in its new order at once
  and the move is answered. Let go outside the list, or Escape pressed while it is carried, and it flies back to
  its own place and nothing is answered; that Escape closes nothing around the list. A move whose answer is a
  promise keeps the new order standing until the promise settles: by then the host's items stand in that order,
  or, where the host refused it, they still stand in the old one and the item slides back. Let go over an item it
  may join, the carried item settles on it and the join is answered instead, naming the two, with no move and no new
  order: a host stands the joined result itself. While that answer is a promise, everything stays where the carry
  left it until the items' keys or their order change or the promise settles.
- **Reaching the edge.** Carried to the top or bottom edge of the box that scrolls the list, the list scrolls with
  it, faster the nearer the edge, and stops at the list's end. The carried item never lengthens what the box
  scrolls.
- **The keyboard.** With its handle focused, Space or Enter picks an item up, the up and down arrows move it a
  place at a time with the others sliding as they do for the pointer, Space or Enter sets it down and Escape puts
  it back; the handle keeps the focus where the item lands, and each step is said to a reader of the screen.
  Taking the focus away puts it back too. The keys join nothing: a host that joins offers another way to do it.
- **One movement.** The slides and the landing take the layer's unfold length and move easing, and a list that
  moves its items as a moving list takes the landing over from where the carry left it, so nothing slides twice.
  Where the person asks for less motion, nothing slides or flies: the items stand in their new places at once.
- **The host knows a carry is under way** from the list's carry event, so it can hold back a re-read that would
  put the rows back under the hand.

## Avatar groups

- **A row of faces is an `AvatarGroup`,** the library's own avatars overlapping in one moving list
  along its row, so a face coming, going or changing place moves as a list item does. Every face is
  an arrival of its own, so the list's filling unfolds: a face put at the row's end unfolds there
  too.
  - It is handed its faces, each with its own lasting id and the props the library's avatar takes,
    and draws them in that order, the first standing over the one after it.
  - Every face is drawn at the group's size, one of the library's avatar sizes, and each overlaps
    the one before it by the library's own overlap for that size.
  - Each face stands on a ring of the ground it is drawn over, as wide as the library's ring for the
    size. The ring is the face's item's own ground rather than a shadow outside it, so it folds and
    unfolds with the face and is never cut while the face moves. Its colour is the page's ground
    unless the host names another for a ground of its own.
  - Every face and the cap stand on the row's vertical centre at every size. A face's item is as
    tall as the face and its ring and no taller, whatever line height the row inherits from the
    words around it, so a face is never lowered onto a line of text.
- **A cap holds the rest.** Given a most, the group draws that many faces and one more avatar
  holding the count of the rest, a plus sign before it, written with the count's separators in
  tabular figures. It widens with its count rather than cutting it, and a count gaining or losing a
  place moves the cap to its new width as an unfolding box does, so what stands after it slides. A screen reader hears the count
  in the host's words, the key `common.aria.others_count`, rather than the sign. The cap is an item
  of the list too, so it unfolds as the first face past the most arrives and folds as the last one
  goes.

## A box that follows what it holds

- **A box whose size follows what it holds is an `UnfoldingBox`.** It holds its content at the
  content's own size, laid out at its widest and tallest from the first frame, and is held to the
  size the content measures; how it moves to a new size is the Motion section of `docs/design.md`.
  Whatever it holds that lies past its edge while it is smaller is hidden.
- **The ground is the host's.** The box draws none of its own, so its classes give it one, or a
  ground laid behind it follows the box's own size.
- **What it measures is read by the held-size module,** which the message pill uses too: the box
  the content lays itself out at, and whether a part of it is folding or unfolding of its own.

## Name and value lists

- **A list of names each with its value is one shape everywhere,** the `pair-list` utility.
  `PropertyList` draws one for the details of a file or a document.
- **From the small breakpoint up, a name stands beside its value;** under it, a name stands on its
  own line over its value, and one pair is parted from the next by more than a name from its value.
- **A value is never cut.** A word or a path that cannot break keeps its whole width, and the list
  scrolls sideways inside its own box; the screen never does, and no value ends in an ellipsis.
- A list of several figures to a row, or a form's label and field, is not this shape.

## List search

- **One search for every list,** the search module. A list hands it, for each record, every text the
  record carries, each marked as shown on the line or not. The phrase typed is matched whole and
  without regard to case.
- **What the line shows is searched.** A number, a state, a badge read on the screen finds its line as
  surely as a word inside the stored data does.
- **A hit is marked where it stands** (`SearchText`): the matched part of every shown text is
  highlighted.
- **A hit only in hidden data is said under the line** (`SearchHit`): when nothing the line shows
  matched, one line under it names the field it matched in and the words around the hit.
- **Letter case is folded in the host's locale** (`docs/boundary.md`). The module is shared and reads
  no app configuration, so each call is handed the locale; the layer's own components hand it the
  host's setting.

## A search folded to a button

- **A search with too little room for its box stands as a button** (`SearchButton`). The room is the width
  of the search's own place, never the window's: under 240px the search folds (the search-fold module), and
  until the place is measured the box stands inline.
- **The button** is an icon button with the search icon, named by the host's name for what it searches.
  Pressing it drops the field below it, against the button's start edge, 288px wide and never wider than
  the screen less a gutter each side. While the field stands the button shows no tooltip, so nothing
  covers the field or takes its Esc.
- **The field takes the focus whenever it opens,** by a finger too: the press is there to type.
- **Esc, a press outside or the focus leaving closes it,** and the words stay. While words narrow the
  list, the button stands marked.

## Item rows

- **One item of a list of work is one framed row** (`ItemRow`). The row draws its own frame; the list
  it stands in, the order of its rows and what a press means are the host's. What the host marks the
  row with, such as the item's id, lands on the frame. The frame takes a ground under a pointer and,
  where a finger has no hover, while it is pressed.
- **A leading column** 1.5rem wide always stands and holds the `lead` slot, such as a drag handle or a
  state's mark; a row given nothing there keeps the column, so every title starts on one edge.
- **The title line** is the item's number as `#` and its id, then its title as the host hands it,
  already in the reader's language. A long title wraps. Where the host says the row is narrow, the
  number takes a line of its own above the title. A chevron stands at the end, pressing the line sends
  `open` with the id, and the keyboard's focus rings the whole row.
- **The `actions` slot** stands at the title line's end, outside what a press opens, centred on the
  first line.
- **The `lines` slot** stands under the title in a moving list that unfolds: each line carries a key of
  its own and holds the space above it as its own top padding (`pt-1`), so the space folds with it.
- **The `chips` slot** stands at the row's foot as one wrapping line, there only where the host gives
  the slot.
- **The phrase the list was found with** is marked in the number and the title, and a row found only in
  hidden data says so under its chips (`SearchHit`).
- **A row off screen skips its styling and layout** until it comes near.
- **Its placeholder** (`ItemRowSkeleton`) stands in the same frame and columns, with the number and
  title line and a line of chips, the number on a line of its own where the row is narrow.

## Tab bar and toolbar

### Two kinds of tab

- **Open-and-close tabs** — files, documents, sessions a reader opens and closes — stand as the
  layer's tab bar (`TabBar`). **Fixed switches within a screen** stand as the component library's
  tabs. Nothing lines up buttons to mimic tabs.

### The tab bar

- **A tab belongs to a screen.** The screen holds the tab list; the tab bar draws it and reports what
  was pressed, what is closed and what was dragged where. The tabs module supplies the list's
  operations: opening into the list, merging a kept list with what opened meanwhile, pinning,
  ordering, choosing what to close, and naming a file tab.
- Pressing a tab, or moving with the arrow keys, Home or End, makes that tab stand, and a standing tab
  always comes into view within the row.
- **Closing** is by the tab's close mark, the middle button, Delete on a focused tab, and the tab's
  menu — close, close others, close to the right, close all. The close mark always shows on the
  standing tab and on hover on the others, and always under a finger.
- **Dragging** a tab onto another puts it before that tab, and onto an empty place puts it at the
  back.
- **Closing what a tab stands on** stands the most recently seen of the tabs left, and with none left
  the screen is empty.
- **A file tab carries the file's name,** and its whole path where files of one name are open
  together. The full path stands on hover.
- **A tab is the row's whole height.** The row's bottom line is drawn over the tabs' last pixel rather
  than as a border under them, so a tab stands exactly as tall as the row — 36 pixels, 40 under a
  finger. The same holds for the library's own tab rows (`TAB_ROW_UI`), whose active line stands at the
  row's bottom edge from the first frame: before the library's sliding line stands, as on a page drawn on
  the server until it hydrates, the chosen tab draws the line itself, at that edge too, so nothing stands
  below the row and it never scrolls vertically. A view switch and the actions
  at the row's right end are small buttons centred in the row, each group parted from the tabs by a
  line, its buttons 4 pixels apart and 4 pixels from the group's edges.
- **A tab's menu under a finger.** A long press on a tab is a drag, so a finger opens a tab's menu by
  tapping the tab that already stands; it drops from the tab's bottom-left corner. A right click opens
  it wherever there is a mouse.
- **Pinning.** A tab's menu pins it or lets it go.
  - Pinned tabs stand together at the row's left end, in the order they were pinned; a tab let go
    stands first after them.
  - A pinned tab shows a pin where its close mark would be, and closes only by its own closing — the
    menu's close, the middle button, Delete — never by closing others, to the right or all.
  - A drag never crosses the edge between pinned tabs and the rest.
  - A screen that closes tabs for room closes the unpinned tab seen longest ago, never a pinned one.
  - A screen may add choices of its own to a tab's menu, under the closings and the pin.
- **A read-only tab bar** shows, switches and pins. It has no close mark and no dragging, its menu
  holds the pin alone, and it does not listen to Delete.
- **Keeping tabs** across visits is the host's: the tabs module reads a kept value only as far as it
  still reads as tabs, and merges it with what the screen opened meanwhile.

### Actions and the toolbar

- **Actions are one group** (`ActionGroup`): work on what the standing tab shows is gathered at the
  right end of the toolbar, or of the tab bar's line where no toolbar stands. Three or fewer stand as
  icon buttons, each named by its tooltip, a toggle standing pressed while on; four or more fold
  into one menu, where a toggle carries its check. A screen never shows two such menus at once.
- **Every icon button is the layer's icon button** (`IconButton`): the library's button drawn as its
  icon alone, named by one set of words that is both its accessible name and its shared tooltip, so
  the two never part. A tap presses it, so a finger held on it names it and lifting presses nothing.
  It stands neutral and ghost unless it is told otherwise, and takes everything else the library's
  button takes: its icon, size, colour and variant, a press, a route, and what a menu or a popover it
  opens puts on its trigger. A menu, a popover or a dialog it opens hands the focus back to the
  button as it closes, as one opened from the library's own button does. A screen of the host's or of
  a console bundle draws an icon button this way, never as the library's button inside the library's
  own tooltip, which no finger reaches. A host of it may switch its tooltip off, as while what the
  button opened lies where the tooltip would stand; it keeps its name.
  `ShellClose` is the close of a modal or a side sheet, named that way.
- **Properties are the last of the group.** What a file or a document is opens from the properties
  action: a popover on the button on a wide screen, a sheet from the bottom on a narrow one, which
  the back gesture closes.
- **View switching.** A view that is on or off is a toggle. A choice of ways of reading one thing is
  a switch whose choices share its width equally (`TabSwitch`). Each choice is the library's small
  button, the standing one outlined on the page's own ground and the rest ghost, so a hover and a
  press fill only the choice's own rounded shape. The arrow keys, Home and End walk the choices, with
  one of them in the keyboard's order. On a phone it shows its icons alone, each named by its tooltip.
- **Dropdowns** open against the edge of the control that opened them. A menu dropped from a button
  is exactly as wide as its longest item and never wider than the screen less a gutter each side, its
  items scrolling sideways together past that, and an item's trailing column takes no room on a row
  that has none. A select's list is never narrower than its control and widens to its longest choice
  up to a limit, and a list on a field being written in is exactly that field's width ("Choosing a
  value"). The layer's overrides of the library state this once.
- **The toolbar** (`ToolBar`) binds the information and buttons for one target in one line, flush
  against it. It fills its container end to end, its borders continue the rows it touches, and its
  items are cells parted by dividers. What does not fit scrolls sideways within it. A cell pushed to
  the end stands at the right, with those after it.
- **A toolbar's button is the library's small button at its own size,** centred in the row with room
  above and below it; the row is 36 pixels tall, 40 under a finger, and no button is stretched to its
  height or to a square cell. A button's hover and press colours fill its own rounded shape and nothing
  round it, so a hovered button never paints its cell or the row. The toolbar sets the small size once
  for every library button standing in it, so a button that names no size of its own stands small, and
  an icon-only button is the library's small square icon button. A button's word never breaks into two
  lines. The toolbar clips what stands past its edge, so a button in it draws its focus ring inside its
  own edge.
- **A cell is as wide as what it holds.** A cell of words keeps the toolbar's own room on either side.
  A cell holding only buttons keeps none of that room, only the small room its buttons stand from the
  row's top and bottom, at its ends and between them. The toolbar tells a button by its being the
  library's button, whether it is drawn as a button or as a link, never by its element. A button the
  shared tooltip names is a button too: the tooltip's own box, holding that button and nothing else,
  counts as the button it holds, so a cell of named buttons keeps no room of words. A cell that is a
  component of the library keeps the padding and gap that component comes with.
- **A bar gathers by the room it has, not by the window's width.** The room is read off the bar
  itself. Short of it, the bar keeps what a hand reaches for first, in the order written, and folds
  the rest into one more-menu at the end. How much room is enough is one reading for every bar, the
  actionbar module's. The choose-all control and the way out of a choosing state never gather.
- **A choosing control stands on the same vertical line as the marks it speaks for.** It stands in a
  cell of words, and its pressable shape reaches out before its box by the room it keeps inside, so the
  box lands where a row puts its own mark; the bar keeps at its trailing edge the room the scrolling
  body's scrollbar takes.
- **A row of the library's tabs keeps its whole height:** fixed, with no padding above or below, the
  tabs filling it, the active line on the row's bottom edge; a row wider than its place scrolls
  sideways and never vertically.
- **The active line stands under the chosen tab** however the tabs around it change while it stays
  chosen: a tab put in front of it or taken away, a tab's name made longer or shorter, in a dialog as
  on a page (the patch under `patches/`).

### Creating

- **Creating is one button** (`CreateButton`). A screen that makes a new thing of what it shows
  makes it from this button and from no other: no create button of a screen's own, no primary icon
  button standing in a row and no create button carrying an icon and a word. One screen stands one
  of it as its own, for the screen's main new thing, and an add that belongs to a row stands its
  own, contained (below). What it creates is the host's word, handed in as its name; what a press
  does is the host's too, whether it makes the thing at once or opens the menu or popover the host
  wraps round it. Where its cell stands is the host's, through a class or a style handed to it;
  everything else handed to it lands on the button, and nothing handed to it changes its colour,
  variant, size or mark.
- **On a wide screen it is a grey icon in the row.** It is the layer's icon button, neutral and
  ghost, with the add mark, standing as a cell of its own at the right end of the row the screen's
  own actions stand in: its toolbar, or its tab bar's action area where no toolbar stands. Its
  tooltip names what it creates and the key that presses it.
- **On a phone it floats.** The same button is drawn instead as a primary solid icon button with
  the add mark, at the library's largest size, fixed at the screen's bottom right, 16 pixels from
  the right edge and 16 pixels above the device's bottom inset, and nothing stands for it in the
  row. It is drawn at the end of the app's root element, above everything the screen draws and under
  everything the library floats over the page: the app's root is an isolated stacking context, as the
  component library makes it, and a dialog's or a drawer's overlay, a menu and a tooltip are drawn
  outside it, so an overlay covers the button however early or late its dialog was set up. The app
  names its root only once its first drawing is done, so the button floats once the app has
  mounted, and a screen drawn in that first drawing, opened straight from its address, floats its
  button in the root as one opened later does. Its fill
  takes the darker step a coloured badge takes (`badge-ink`, `docs/design.md`), so its white mark
  reads at 3:1 or better in both modes. Its medium corner is a button's, since nothing but a face and
  a dot is round. It carries `data-screen-foot`, so what a console floats of its own accord stands
  above it (`docs/console-bundles.md`, "How a bundle mounts"). A finger held on it names it, as on
  every icon button; its key is not shown, since a phone has none.
- **An add that belongs to a row stays in its row.** Only the screen's main new thing, a new mail
  or a new note, floats on a phone. A create button whose add belongs to a row, a sidebar's or a
  list's head, a tab bar's tab add, or the row of a dialog, a drawer or a sheet, is marked as
  contained (`contained`) and is then the grey icon in its row at every width, the layer's icon
  button as it stands in that row: it never floats, so it shows and is pressed only where its row
  shows, and a sidebar hidden on a phone leaves nothing of it over the screen. It answers no key and
  its tooltip names none, since the screen's key presses the screen's own button. A screen may stand
  any number of contained create buttons in its rows beside its own one, and none of them takes room
  from a list's foot.
- **A list under the floating button keeps room for it.** The layer's `--bmo-create-room` token is
  the room the button takes from a list's foot on a phone, the button, its gap from the edge and the
  device's bottom inset together, and nought on a wide screen. A screen standing the button pads the
  scrolling end of its list by that token, so the last item, scrolled to its end, stands clear of the
  button.
- **A menu wrapped round it stands on the button.** A menu or popover the host wraps round it takes
  for its content the settings the `create-button` module's `menuContent` makes from the button the
  component exposes, made once as the screen is set up and handed over from the menu's first drawing
  on, since the library passes on to a menu's content only the settings present as the content is
  first set up. Where the button floats, on a phone, it is drawn elsewhere in the page and the menu
  finds nothing of it in its own place, and where it stands in its row, on a wide screen and marked as
  contained at every width, what the menu finds is the button's cell, which takes no focus; so the
  settings place the menu against the button's own box wherever it stands as the menu opens, align
  the menu to the button's end edge, and hand the focus the menu held back to the button as the menu
  closes; a focus the reader moved out of the menu as it closed, a press on a field outside it, stays
  where it went. The host lays its own content settings over them.
- **Its key presses it.** A create button that is not contained answers one key, `n` unless the host
  names another or none, and a press of that key does what a press of the button does: it clicks the
  button itself. A menu or popover the host wraps round it lands its trigger's handling on the button,
  as everything handed to it does, and the library's menu and popover triggers open on a click of the
  button, so such a menu opens on the key as on a press, in both shapes, with no handler of the host's
  own. The key acts only while the button stands enabled, while no field holds the typing and while
  nothing floats over the screen, so a key typed into a form or under a dialog makes nothing. The key
  is named once, as the button is set up.

## Settings

- **Settings are a list of sections and the open section beside it.** The list stands in a column at
  the left, each section one line of an icon and its name, the open one marked; the section's own
  name heads the right, with the close mark at its right end, and its content scrolls under it. On a
  narrow screen the whole fills the screen and opens on the list alone; a tap on a section goes into
  it, the head then carrying a back arrow before the section's name, and the arrow or the back
  gesture returns to the list. The frame, its sections, their names and how an address opens one are
  the host's; the layer supplies what a section is built from.
- **A section's content stands in groups** (`SettingsGroup`) under small headings, each group a column
  of rows parted by hairlines, with room beside its heading for something centred on it at its right.
  The heading's line stands 8px clear above and below, on the 4px grid, whatever stands beside it.
- **A row** (`SettingsRow`) carries its name and, where needed, one muted line under it at the left,
  and its control at the right: a choice of two or three a segmented control (`SettingsSegment`, a
  group of radios to a screen reader, named by the setting it stands for), a longer one a list, an
  on-off a switch, an action a button. A row whose control does not fit beside its name puts the
  control under it, at the right.
- **Settings that stand as a table change in their cells.** A cell is one box from edge to edge of
  its column and row (the settings-cells module). A value that is one of a list is a
  `SettingsChoiceCell`, saved as it is picked, a refused save said in a notice; one that takes fields
  of its own is a `SettingsPopoverCell`, a dropdown at the cell.
- **Everything in a section takes effect as it is changed.** Nothing waits for a save.
- **A setting that needs a form of its own opens one** (`SettingsDialog`): a dialog with its title,
  an optional description, its body and a footer, wide enough for a table's row where it asks.
  Handed its form's opened-with snapshot (or, for a form with no values to hand, told whether it
  holds changes), it asks before it closes on changes, by every way of closing (see Forms); handed
  nothing, it is no form and closes at once.
- **The theme and palette pictures** — `ThemePreview`, `ThemeSwatch` and `PaletteSwatch` — draw an
  entry in one mode on their own box, as a row's choices.

## Sharing

- **One dialog shares a thing** (`ShareDialog`), whatever is shared: by a link anyone holding it opens,
  and with members of the reader's company where the host offers them. It is a small form, so it is
  the settings dialog in the middle of the screen at every width, titled by what it is, the name of
  what is shared under the title where the screen behind does not say it. The link part stands first;
  the member part stands under it only where the host hands a member road, and a host that hands none
  gets the link part alone.

### The link

- **The dialog makes, shows and ends one share link.** The link's action is the footer's; the
  member part's actions stand beside what they act on.
- **The host hands it the road its links go by** (the share-links module): how the one standing link
  is read, how one is made for a span, how it is ended, and the page a link opens, as a path or a
  whole address. The dialog calls no server and knows nothing of what a link opens. The host also
  hands it the spans offered, each a value of its own and the words it is chosen by, and which one is
  offered first; which spans there are is the host's policy.
- **It opens on what stands.** Each time it opens it reads afresh, a skeleton standing while it reads.
  With no link it offers the spans as one dropdown, and making one is the footer's action; with a
  link it shows the address in a read-only field in the machine face, every character chosen on
  focus, a copy button beside it naming itself in a tooltip, and a chip of the link's end. Ending the
  link is the footer's action, in the colour of an action that removes something.
- **Making one leaves the dialog standing.** The link made takes the form's place, so the address is
  read and copied where it was asked for. A link is given another life by being ended and made again;
  nothing edits one.
- **The address is one somebody outside can open:** the road's page read against the page the
  dialog stands on.
- **A link's end is shown as the date it ends on, never as time left.** The chip says the date it
  stands until, in the host's short date format, with the moment it ends to the minute in a tooltip;
  a link that never ends says it has no end, and one past its end says it has ended, in the failure
  colour. The share-links module's reading is the one every screen uses wherever it names a link's
  end, so a list of links and the dialog read alike. Whether a link has ended is read against a
  clock moved while the screen stands.
- **A copy says whether it worked** on the message pill. A refused read, make or end says why inside
  the dialog, in the host's words for the failure where it hands the dialog its own reading of one,
  and the server's message otherwise.
- **The screen is told what it is shared by.** Each read, make and end tells the screen behind the
  link's end as it now stands, or that nothing is shared by link, so the screen need not ask the
  server again.

### Members

- **The host hands it the road members go by** (the share-members module): a search of the people
  the thing may be shared with, given words; who it is shared with now, each a person and a
  permission; sharing with one or more people at a permission; changing one member's permission;
  taking one member off; and the permissions it grants, where it grants fewer than all. A person is
  the account key, the name, the organization and the job title. Who the people are, where who is
  shared with is kept and which permissions there are to grant are the host's; the dialog calls no
  server.
- **A permission is `read` or `edit`, and the host grants one or both.** A host that names none
  grants both. A member is given `read` where the host grants it, and `edit` where it grants that
  alone.
- **Each member's row offers the permissions granted in one dropdown,** read first, and another is
  chosen there. A member who holds a permission the host no longer grants keeps it shown among them.
  Where a row would offer one permission alone, it says that permission in words where the dropdown
  would stand, and nothing on the row changes it.
- **Members are found by a search** in one field under the part's label: it asks the road once typing
  stops, drops an answer to words already typed past, and offers each person by name with the
  organization and job title under it, the words typed marked where they stand. The people found
  stand in a menu only while words are typed, and the menu keeps them while it closes. Whoever it is already
  shared with is not offered again. One or more are picked, each standing as a chip in the field, and
  the share action beside the field shares with all of them at once and empties the field.
- **Each member stands on a row** under the field: the name with the organization and job title
  under it, the permission, and an icon button that takes the member off, named in its
  tooltip.
  With nobody shared with, one line says so.
- **Every change takes effect as it is made.** Sharing, changing a permission and taking a member
  off are each stored on their own, so nothing waits for a save; the control that made a change
  spins until it stands.
- **It opens on who it is shared with.** Each time the dialog opens the member part reads afresh, its
  rows a skeleton while it reads, the field and the label drawn at once. A refused read, search,
  share, change or removal says why inside the member part, in the host's words for the failure where
  it hands the dialog its own reading of one.
- **The screen is told how many it is shared with.** Each read, share and removal tells the screen
  behind the count of members as it now stands.

### Both parts

- **What stands is kept while the dialog closes,** so its body does not blink on the way out.

## Messages

- **Everything told to the reader stands in one place:** a notice of something that arrived and the
  word that an action went through or did not stand on one pill at the top of the screen, centred
  (`MessageIsland`, driven by the island module). It stands in place of the library's toaster, which
  is not stood up, and the browser's own dialogs are not used.
- **The pill tells and never asks.** A question the reader answers before an action — the one asked
  before changes are thrown away included — is a small dialog in the middle of the screen
  (`QuestionDialog`, opened through the question module), never the pill.
  - Its title is the question, naming what the action is taken on or throws away; the item it is
    taken on stands under it where the question does not name it, and what going through does stands
    in its body where that is more than the question says.
  - Its foot holds the way out first, cancel, and the way through last, in the error colour, under
    the action's own verb rather than a bare yes.
  - Only the way through answers yes. The way out, its close, Esc, a press outside and the back
    gesture close it and answer no.
  - A question asked while the page is being left is holding that navigation, so it takes no entry
    of the back gesture (see Floating things); every other way out still answers it.
  - The question asked before changes are thrown away is the key `common.title.discard_changes`,
    gone through with `common.action.discard`.
- **It is a pill of one radius at every size.** With a line to say it is a narrow line; with a
  description or something to press, it widens into a card of the same rounding. It is measured and
  given that size, so it moves between shapes instead of jumping.
- **It is never wider than the reading width.** Its width stops at `--ui-container`, and on a screen
  narrower than that it takes the screen's width less a gutter of 16px each side.
- **It unfolds from its own centre,** from no width to its full width, and folds back the same way.
  Only what it says fades. Its words are laid out at full width from the first frame and hidden past
  its edge until it is open. Where less movement was asked for, it stands and goes at once.
- **The whole of it is the press.** Where a notice leads somewhere, pressing it goes there; where it
  leads nowhere, the press puts it away. A further press it offers is a button of its own inside it,
  at the small size, as tall as a line of its words on a pointer and a finger's height on a touch
  screen: at the line's end, centred on it, where the notice says one line, and under its words where
  it says more. Hovering or pressing the words colours the whole pill, edge to edge and behind its
  keys, never a block of the words' own that ends against a key; a key keeps its own colours over it,
  and hovering a key colours the key alone.
- **One stands and the rest wait.** The one standing carries how many are behind it, and the next
  takes its place the moment it goes, so the pill morphs from one to the next. The same thing said
  twice replaces itself where it stands. The line holds five, and drops its oldest end.
- **Back does not take a notice.** A notice goes on its own, and a press of back spent on one is a
  press the reader has to make twice, so the pill is not registered with the back gesture.
- **Its surface is fixed dark in both modes,** its words and marks with it. The tone is carried by the
  mark alone — a note, success, a warning, a failure — never by the whole surface.
- **Where it stands.** Over everything else, drawn into the page's body beside what the library floats
  there. It follows the visible screen's top, so a page pushed up to reveal a focused box does not
  carry it off, and keeps clear of the top safe area.
- **What is not this.** A confirmation that belongs to the row it acts on stays on that row, and a
  form's refusal stays beside the field refused.

## Forms

- **A field's words stand under its control.** The library's field draws its description between
  its label and its control; the layer's override draws it under the control instead, 8px down as
  the help and the error stand, so fields side by side start their controls on one line whether
  each carries a description or not. While the field's error stands it takes the description's
  place and the description is not drawn. A field whose label stands beside its control keeps the
  library's row. A hint in the label's row is a word or a figure; anything longer is a description.
  No screen places a field's words or its error itself.
- **A form saves once, from its foot.** A form that edits stored values carries one save in a footer
  that stays put while the body scrolls. What is changed is held in the form until the save sends
  every changed value together; a dialog closes once its save has gone through. The form-save module
  holds this, its parts registered with it.
- **Save is on only while the form holds changes.**
- **A form holds changes only while its values differ from what it opened with.** The form-save
  module's opened-with snapshot (`useOpenedWith`) reads this, and it is the one reading of it: a
  screen hands the form's values, never a flag of its own, and the snapshot is taken of those same
  values once the form stands open with its data in it. A form opened and closed untouched holds no
  change, a new record's empty form among them, and neither does a change written and then put back.
- **A form of more than one subject stands in tabs** (`DialogTabs`): one panel to a tab, drawn by the
  slot named by its value, every panel mounted in one place so what was typed is kept; a dialog that
  is only read (`reading`) draws a panel once its tab is opened. A refused save opens the tab holding
  what was refused and marks it, and a control the browser finds invalid opens its tab. The row is
  left out where there is one tab.
- **The snapshot is taken once the form is filled.** A dialog's form is snapshotted when the dialog
  opens and the screen says its form is ready (at once where it says nothing), after everything the
  opening set off has been drawn. Until the reader first presses or types anywhere on the page after
  that, a change of the values is the form being filled rather than an edit, and the snapshot
  follows it; a form whose data may land after the reader's first press says when it is ready.
  Closing the dialog drops the snapshot and the next opening takes a new one. A form standing on a
  page opens with the page.
- **The snapshot is taken again only while the form stands.** Taking it again (`take`), as after a
  save that went through, does nothing while the form is closed or its data not yet in it, so an
  answer that lands after the dialog closed leaves the next opening to take its own snapshot and to
  follow the form being filled.
- **Values are compared as the inputs leave them.**
  - A string is compared trimmed.
  - A number is compared by value, and a number and the text an input writes for it are alike.
  - A date or a time is compared by the ISO text it gives for itself, so two values naming the same
    moment are alike whatever object holds them.
  - Missing, null, an empty or blank string, a number that is none and an empty list are all alike
    empty, a key holding an empty value is alike to no key, and an object holding nothing but
    empty values is empty too.
  - An object is compared key by key, a list item by item in order, and any other object (one that
    gives no text for itself) by identity.
  - Where two writings mean the same thing to a screen, the screen hands the meaning as the value.
- **A block that has no values to hand says itself whether it holds a change.** The close
  guard of a floating form, a block of a form's frame and the settings dialog each take either the
  snapshot or a check of the screen's own. The check is only for a block whose changes are no
  values it can hand: an editor holding its own buffer that says only whether that changed, or work waiting as a
  list of operations rather than as values.
- **Save saves at once.** What a field's change sets off is said beside the field before the press.
- **A save that went through is what is saved from then on.** The form takes the answer as its new
  saved values, so it holds no change the moment the save is done: once what the save set off has
  been drawn the snapshot is taken again from the values the form then holds, by the frame for each
  block it saved and by the screen for a dialog that saves itself.
- **Leaving with changes asks first.** Closing a dialog whose form holds changes — its close, Esc, a
  press outside, the back gesture — and leaving the page ask first, in the question dialog, whether to
  throw the unsaved changes away: discard drops them and goes, and every way out of the question
  stays. With nothing changed it goes at once.
- **Back leaving a page with changes keeps the address until the reader discards.** The browser has
  already moved the address when back reaches the page, so the move is refused at once and the
  address returns to the form before the question opens. The question then stands as any floating
  thing does, with an entry of its own, so back on it puts it away and leaves the form with every
  change as written and the address unmoved. Discard goes where back was going, back through the
  history, so the page left stands ahead of it as after any back. A move back to where the reader
  already stands, as back taking a floating thing's entry away, is no move and asks nothing.
- **A dialog never closes itself past the question.** The component library's modal closes on its
  own when the close in its corner is pressed, beside whatever the close says to the screen. So a
  dialog with a close guard (`useCloseGuard`, which the settings dialog holds) takes every request
  of its modal to close as a request to leave, handed to the guard, and the dialog closes only when
  the guard lets it go; the modal's open state is never bound both ways. The request reaches the
  guard through the open state alone, and the modal is left to dismiss itself with the guard the one
  refusal: an outside interaction the modal refuses on its own, such as a menu handing the focus
  back to its trigger while a picker in the dialog stands open, is never read as a request to close
  and raises no question. The press of that close then reaches the guard through the modal alone,
  so a screen clearing its form as the dialog closes raises no question; where a press does reach it
  twice, a request to leave a dialog already closed is none. A screen that builds its own dialog with
  the guard and `ShellClose` in the modal's close slot wires it the same way. The guard also says
  whether its form holds no change (`dismissible`); a modal bound to it reports every outside
  interaction it then holds off as a refused close, a refused focus among them, so a screen that
  answers that report by leaving asks where nobody asked to close.
- **A refused save keeps every change as written,** with the reason under the field it names. A save
  made in several steps stops at the first refusal, and what went through before it stands as saved.
- **A text box of a form grows with its text and never scrolls inside** (`GrowingTextarea`). It is
  measured again whenever its width changes as well as its text — a scrollbar appearing, the window
  resized, a webfont landing — and growing moves neither the scroll around it nor the caret off the
  screen. Only a box pinned outside a scroll stops at a height.
- **A number box stands as wide as the values it takes** (`NumberInput`), with its unit after it.
  Each carries its two step buttons, each naming itself in a tooltip. On a wide screen they stand
  stacked at its trailing end, up over down, each half the box's height; on a narrow screen they stand
  at its two ends, minus at the leading end and plus at the trailing one. On a touch screen the box is
  taller and each button 24px or more.
- **What is not a form** takes effect as it is done and carries no save: a table whose cells are each
  their own editor, a page of standing switches, a list whose records are each stored on their own.

## Choosing a value

- **A value is chosen from a list in one select** (`ChoiceSelect`), the component library's select
  menu with the search held by the rule below. It takes everything the library's select menu takes:
  its value, one or several, its value key, its placeholder, its size, its look and its slots. A
  screen stands it wherever a value is chosen from a list, a filter's among them, and never the
  library's select, select menu or input menu bare, nor a dropdown menu of checks standing in for a
  select.
- **A list searches once it holds more than seven choices, and otherwise only where it is found on
  the server or takes free entry** (the choices module's `SEARCH_ABOVE`). The count is of the
  choices it is handed: a group's label and a separator are no choices. A list read from data
  therefore takes its search the moment it grows past seven, on every screen at once, and no screen
  sets the count its list searches at.
- **A list found on the server always searches.** The screen hands the road that finds choices for
  the words typed (`find`); once typing stands still for a pause the road is asked, only the answer
  to the last words asked lands, and the list shows that answer. Before anything is typed it shows
  the choices it is handed, among them those already chosen, so the field names them.
- **A value the list does not hold is typed in free entry.** The screen turns it on (`createItem`)
  where a value is taken from the list or written new, a role picked from a catalogue or typed as
  free text. Free entry always searches, however few choices the list holds, so there is a field to
  type into. Once the words typed, their ends trimmed, are no choice's label, letter case folded,
  and no choice's value, they stand as the last entry of the list with the pack's words for taking
  them as a new value; choosing it hands the screen those words (`create`) and changes no value of
  its own, so the screen adds the value and chooses it. A list of one value then closes, as it does on
  any choice, and a list of several stays open. Over a road, nothing is offered while the
  road is asked, since its answer may hold the words. Without free entry the select takes no value
  the list does not hold.
- **A list of several values in free entry may end a value at a separator.** The screen names the
  characters that end one (`separators`), such as the comma and the semicolon of an address. Once
  the words typed into the search hold a separator, however the keyboard wrote it, the words up to
  the last one are taken, each piece between separators a value with its ends trimmed, and the
  search keeps only what follows it. Enter ends the words the same way wherever no entry of the list
  stands highlighted to be taken instead, as while the road is asked; such an Enter takes the words
  and does nothing else, so it lets no value already chosen go, however soon after the typing it
  comes. Words pasted that hold a separator or a line break are cut there, and every piece is
  taken. Words taken are the choice
  whose label or value they are, chosen and never let go, and otherwise handed to the screen as free
  entry hands a new value (`create`); a new value taken from the list's own entry clears the search
  too. Where the screen asks for it (`takeOnClose`), words left typed are taken the same way as the
  list closes, by Esc, a press outside it or the back gesture; Tab stays inside the open list, as
  in every select. While a word is being composed in an input method, its separator waits for the
  word to be committed. A list of one value takes no separators, since its value is the one the list
  closes on.
- **The list opens against the control's leading edge,** as every dropdown does (see "Tab bar and
  toolbar"), and against its trailing edge where the leading one leaves the list no room on the
  screen. Only a list that fits against neither edge is slid back inside the screen.
- **The list is never narrower than its control and widens to its longest choice.** It stops at the
  smaller of 20rem and the screen less a gutter each side, and a control wider than that limit gives
  the list its own width, never past the screen. A choice's label and the line under it are one line
  each; one longer than the list is cut at its end, and the cut line's tooltip says it whole
  ("Tooltips"). While the list stands open it never narrows, so typing does not make its width jump.
  The search field, an empty list's words and the entry offering a new value fill the list's width
  and never widen it. A list on a field being written in (the library's input menu) is that field's
  width.
- **The line under a label tells apart choices of one name.** A choice shows it only where another
  choice of the list standing shows the same label, its ends trimmed and its letter case folded: the
  list handed, or over a road the last answer. A line on a choice whose label is its own is not
  drawn, and the search does not match it.
- **The control names what is chosen by its label,** each chosen value among them, whatever the words
  typed leave in the list. It knows a label from every choice it is handed, the road's last answer and
  every choice that stands chosen, so a value chosen from an earlier answer is still named by its
  label once a later answer, or one that found nothing, leaves it out.
  The slots on the control's own side, leading, default and trailing, are handed the chosen choice,
  or those chosen in a list of several, whatever the words typed leave in the list.
- **The search field stands at the top of the opened list,** above the choices, its search mark
  leading and the pack's words for a search as its placeholder. It has no edge of its own, so while
  it holds the focus it takes the elevated background, as a field with no edge does. Opened by a pointer or a key, the
  field takes the focus, so typing searches at once; on a touch screen it does not, so the keyboard
  covers nothing until the field is pressed. What was typed stays while the list closes, so the
  closing list shows what it showed until it is off the screen, and is cleared as the list opens
  again; a list of several values keeps the library's own clearing when a choice is made, since it
  stays open.
- **What a choice shows is what is searched:** its label and the line under it where it stands, matched by the
  search module as every list search is (see "List search"), the matched part marked where it
  stands. A group's label stays while any of its choices does, and a separator stands only between
  groups that both stay.
- **The list moves as the words narrow it,** as every moving list does (`docs/design.md`,
  "Motion"): the choices that stay slide to their new places, one the words leave out folds to
  nothing where it stood and one they bring back unfolds where it lands, every one at once, and a
  group left with no choice folds as one. Each choice is known by its value, so it is the same
  choice wherever it stands. The list moves only once it stands open: as it opens, with the words of
  its last opening cleared, it stands as it is drawn. A reader who asked for less movement sees the
  list change at once.
- **An empty list says why.** Nothing matched the words: the pack's words for no match. No choices
  at all: the pack's words for an empty list, or the screen's own word for its list where the
  wording guide gives one. A refused find: the pack's words for a search that failed. While the
  road is asked, the choices it last answered stay shown and the field's busy mark spins; where it has
  shown none, a skeleton line stands where the answer will. A screen whose own choices are still on
  their way says so (`loading`): the field's busy mark spins, and until its first choices land a list
  that holds none shows the same skeleton line rather than the words for an empty list. A list that
  landed holding none keeps those words while the screen reads it again.
- **A choice of nothing is a choice like the others.** A choice whose value is the empty string, such
  as nobody, no parent or all, is listed, chosen and named as every choice is, and choosing it sets
  the value to the empty string. The library's list takes no entry of that value, so the select hands
  it to the list under a key of its own and back as the empty string, in the value it hands the screen
  and in every slot. Where no choice holds the empty value, an empty value is nothing chosen and the
  placeholder stands.
- **A preview beside the list follows the choice the pointer or the keyboard rests on** while the
  list is open, and stands in the chosen one otherwise (the list-preview module). Each choice carries
  its value on the module's `PREVIEW_ITEM` attribute. The select highlights a choice without moving
  the focus, so the preview hears the select's highlight; a list that moves its focus onto the
  choice it rests on is heard by the focus moving between its items.

## Parting two regions

Every line that parts two regions of a screen and is dragged to size them wears one look and is
dragged one way, whoever lays the regions out: the component library's splitter, its handle given
the shared style (`SPLIT_HANDLE`), or a host that sizes a region itself behind the shared handle
(`SplitHandle`), which draws itself in that same style.

- **One line on the boundary,** one pixel in the border colour on whole device pixels, and no second
  line beside it. The handle takes only the line's own pixel in the layout, so the regions reach the
  line itself; a region whose own border stands on the boundary has the handle laid over that border,
  so the two are one line.
- **The room a hand aims at is wider than the line:** eight pixels across it, centred on the line's
  far edge, drawn over the regions' edges, so thinning what is seen does not thin what can be
  grabbed; where the screen's main pointer is a finger it is twenty-four pixels, centred the same way.
  Over that room the pointer takes the resize cursor of the direction the line moves in.
- **The line keeps its colour at rest and under the pointer, and takes the accent while it is
  dragged.** Focus brought by the keyboard fills the grab room with the accent at two fifths, with no
  ring; a press of the mouse gives no focus.
- **It is dragged by mouse, finger or pen and moved by the arrow keys.** From the press to the
  release the handle holds the pointer, and while any handle is dragged no frame on the page takes
  the pointer, so the size follows the pointer over a frame, past the window's edge and anywhere
  else, and the drag ends wherever the button is let go. The page shows the resize cursor and
  selects no text meanwhile. The layer's stylesheet carries that shield, and `SplitHandle` brings it
  with itself, so a page drawing the handle without the layer's stylesheet keeps it. The dragged handle
  marks the page's root and the shield reads that mark alone, so a change anywhere else on the page
  never restyles the whole page. An arrow key
  along the line's direction of travel moves it one step.
- **`SplitHandle` serves two kinds of host.** One binds the size in pixels with its bounds and says
  whether the sized region stands before the handle or after it; the handle then sizes it as it is
  dragged and stepped, mirrored in a right-to-left page, and the host keeps the size where it likes.
  The other keeps its own sizing, as a component that measures its own drag does, and leaves the size
  unbound: it takes the press itself and each arrow press as a step along the screen's axis, while
  the handle still holds the pointer, shields the frames and draws the look. Either way the handle
  tells the host when a drag begins and ends, and the host names the handle in words of its own and
  places it, between the regions or over a region's own border.

## Choosing from a side list

`ChoiceSidebar` is how a screen chooses the one thing its body stands for out of many — an
organisation, a unit, a box — where a select would hide a list that keeps growing behind one small
control. It holds the list beside the body, searched as it is typed, and the screen's body in its
default slot. What the list holds, which entry is chosen, what choosing does and what the body
shows are the host's; how the list is searched, drawn, laid beside the body and opened on a phone
are the component's.

- **The list is the host's entries, in its order.** Each entry is a choice, by its value and the
  label it is shown by, or a heading over the choices after it, written as the library's own items
  write a label. A choice may stand indented by a depth, so a tree of units stands as its rows, and
  may carry a muted line under its label. The chosen value is marked as the page's current one, and
  choosing a row hands its value to the host, which chooses it in its own way — a step of the
  history, a value of its own. Rows are the library's ghost buttons, the chosen one soft.
- **A row may carry a place of the host's at its trailing end** (the `trailing` slot, handed the
  entry and whether it is the chosen one): an icon button, or the trigger of a menu that sets the
  entry's state in place. The place stands over the row's button as its sibling, never inside it,
  inset by the row's own small step from the row's end and centred on the row's height, and the
  row's words end where it begins, however wide the host's place stands. A press on it chooses
  nothing and leaves the drawer open; the host's menu opens over the phone's drawer, every item
  taking its press, and Back takes the menu off alone. What the place holds and what it does are
  the host's.
- **A search box heads the list,** with the search icon leading and the host's name for the list in
  its accessible name, and an action of the host's beside it at the head's trailing end, an add among
  them. Where the room left for the box is short, in the drawer too, it stands as the search button
  ("A search folded to a button"). Typing narrows the rows to those whose label or line under it holds the words, through the
  search module, the matched part marked where it stands (`SearchText`). A heading stays while any
  choice under it does, and goes with the last. The rows are a `MovingList`: as the words narrow them
  and give them back, the rows that stay slide and the rest fold and unfold. The rows' words and the
  search box start on one line, the list's own padding and the rows' together as wide as the head's. Nothing matching says so in one line, the host's own
  words where it names them and the pack's otherwise.
- **The list keeps its place while it is read and says why a read failed.** Until the host hands it
  entries it stands as a skeleton of rows; a list the host says failed shows the reason in its place,
  with a refresh that spins while the host reads it again and hands the press to the host. An empty
  list says so, in the host's words where it names them.
- **On a wide screen the list and the body stand side by side,** parted by the shared splitter
  ("Parting two regions"), dragged to widen either: the list takes about a quarter of the width, at least
  enough for its search and a name and at most two fifths, and the width is kept in the browser
  under the key the host names. Each scrolls on its own, the list's scrollbar on the list's edge, and
  the list's head stands as tall as a tab row, its line under it.
- **A row heading the body meets the list's head in one line.** While the list stands beside it, the
  body is told the head's height (`--bmo-list-head`): the shared table's column names stand that tall
  inside it ("Tables"), and a heading row a screen draws itself, such as the weekdays over a month,
  takes the same height, so its line runs on from the line under the list's head. A tab row heading
  the body is already that tall. With no list beside it the body is told nothing, and such a row keeps
  its own height.
- **On a narrow screen the body fills the screen** and the list opens as a bottom drawer
  (`FULL_SHEET`) from one button at the head of the body, which carries the chosen entry's label and
  the unfolding mark; a label it cuts short reads whole in its tooltip. The drawer is titled by the
  host's name for the list, its search heading it, and choosing a row closes it. With nothing
  chosen the button carries the list's name, and while the list is unread it stands as a skeleton bar.
- **The button stands in a row of its own unless the body places it.** By default it heads the body
  in a row that holds it alone. A body with a toolbar row of its own takes the button from the body
  slot (`opener`, a component that draws the button on a narrow screen and nothing on a wide one) and
  places it there, and says so (`openerInBody`): the list then draws no row of its own, so the phone's
  toolbar stays one row and the body keeps the room.
- **A host whose reader has one choice or none may lay the list aside** (`listed` off): the body then
  stands alone with no list, no splitter's line and no button, as it would with no component around it.
- **The body stays standing whatever the list does.** It is drawn once and kept as the width crosses
  from wide to narrow and as the list comes or goes, so a host that learns only after its first read
  whether to lay the list aside reads nothing of its body again.
- **Its rows may be drawn by another part standing in their place** (the `list` slot), as the side
  tree's are: that part is handed the choosing, which closes the drawer and hands the value over as a
  row does, and may hold the search's words itself (`words`, bound both ways). Everything around the
  rows stays the list's: the head, the search box, the skeleton, the failure and the empty lines, the
  button and the drawer. The entries it is handed still name the chosen label and say whether the
  words leave anything, so the part standing in is drawn only where they do. A part whose rows lead
  with an icon or a picture says so (`leadingIcons`), and the search lines up with those rows part
  for part: its box stands on the rows' own box at the rows' size, its icon on their leading marks
  and its words on their words.

## Choosing from a side tree

`ChoiceTree` is the side list for a host whose choices are a tree — an organisation's parts, each
inside the one above it — where the body stands for one node of it. It is a `ChoiceSidebar` whose
rows are the component library's tree: everything the side list does around its rows it does here
in the same way, from the same component, and the props it shares with the side list mean the same
there. What the tree holds, which node is chosen, what choosing does and what the body shows are the
host's; how the tree is searched, drawn, opened and laid beside the body are the component's.

- **The tree is the host's nodes, in its order.** Each node is a key, the label it is shown by, the
  address of its holder's profile picture where one is kept, an icon leading it where the host names
  one and it keeps no picture, a badge after its label where the host names one — a
  word saying what kind of node it is, drawn as a small neutral badge on the label's line — and the
  nodes under it. How far a row stands in comes
  from its depth in the tree alone, at the library's own step for each level; the host computes no
  indent.
- **A row leads with the picture where its node keeps one,** the library's avatar at the size and
  place of the mark the row leads with otherwise, and with the mark where it keeps none; where a node
  keeps both, the picture leads. The layer names no address of its own: the address is the host's,
  and a host reads the picture's bytes from its own service.
- Where a node at the top level leads with an icon or a picture, the search and the rows share one
  padding: the search's box stands on the rows' box, its icon on the rows' leading marks and its
  words on their words, and a row with neither has its words on the mark line. With neither at the
  top level the rows' words start on the search box's line, as the side list's do.
- **A node holding others opens and closes** by the chevron at its row's trailing end, which turns
  to say which, or by the library's own keys. The chevron is the only part of the row a press opens
  and closes it by. Its tooltip, the shared one (`HintTip`), names what a press does, in the pack's
  words: `common.action.expand` on a closed node and `common.action.collapse` on an open one; a
  finger brings it up by resting on the chevron, since a tap there acts.
- **Choosing a row hands its key to the host,** which chooses it in its own way, a step of the
  history among them, and closes the drawer it was made in; the press itself neither opens nor
  closes the row, which stands open once the host has chosen it, as the next point says. Enter and
  Space choose the row the focus stands on, and the arrows walk, open and close the tree, the
  library's own keys. The chosen node is the tree's selected one, said to a screen reader as
  selected, and drawn as the library draws a selected row.
- **The way to the chosen node stands open and marked.** Each node above the chosen one stands open,
  and the chosen one too, so the nodes under it stand in view; this holds when the host chooses
  another node and when it hands new nodes, such as the parts of another node read only once it is
  chosen. Each node above the chosen one carries a dot of the primary colour at its trailing end
  and its label in heavier, highlighted words, and a screen reader hears it as holding the chosen
  one, in the pack's words (`common.aria.holds_chosen`), so the way down to the chosen node reads at
  a glance. A node the reader closes stays closed until the chosen node or the nodes change.
- **The chosen node stands in view.** As the tree first stands with its nodes, as its drawer opens and
  whenever the host chooses another node or hands new nodes, the chosen node's row is scrolled into
  the list's view, the list moving no further than it must; a row already in view moves nothing.
  While words narrow the tree nothing is scrolled for the reader.
- **Nothing moves as the choice or the nodes change.** A row is known by its node's key, its depth
  is drawn with it, and the rows stand at once in their new places with no transition of their own,
  no colour fading and no chevron turning, so a row never stands at a wrong depth or slides for a
  moment. A row opened or closed by the reader stands at once as well.
- **The search narrows the tree** to the nodes whose label or badge holds the words, through the
  search module, the matched part marked where it stands (`SearchText`), and keeps every node above one
  that stays, so each match stands in its place in the tree, the nodes over it open. While words are
  typed the tree's rows move as the side list's do as the words narrow them and give them back, the
  rows that stay sliding and the rest folding and unfolding; this is the one change that moves them.
  Clearing the words gives back the tree as the reader had opened it.
- **A row takes a drop where the host asks for one.** The host names the kinds of data a drag
  carries that its rows take, and may refuse a row. While a drag carrying one of them stands over a
  row the host takes, that row's label stands lit in the primary colour, and a drop there hands the
  row's key and the drop to the host, which acts on it. A row the host refuses, and every row while
  the drag carries none of the kinds named, takes nothing and stays as it is.

## Dates

- **A date is chosen on one calendar** (`DateCalendar`), the component library's own calendar of
  days, one date, several or a range, with everything the library's calendar takes: its value, its
  bounds, the dates it refuses, its size and its cells. A screen stands it wherever it lets a date be
  chosen, in a popover under a field or open on the page, and never the library's calendar bare.
- **Each paging button is named** in the shared tooltip, in the host's words, as every icon button
  is (see "Tooltips"). Among the days the outer two page a year and the inner two a month; among the
  months the inner two page a year; among the years they page a run of years. Each carries its name
  as its `aria-label` and its `data-tooltip`, and the markup button layer names it, so a screen
  reader hears the words the tooltip shows and a finger held on a button names it without paging.
- **Its heading steps through the views,** the library's own way: a press on the month shown opens
  the months of its year, a press there the years, and a press among the years comes back to the
  days. A month or a year chosen there opens the view below it on what was chosen. The heading is
  the calendar's own, so a caller fills every other slot of the library's calendar but that one.

## A held finger

- **A finger resting on one point for half a second is a hold,** a touch screen's right press: it
  opens the menu a screen offers there, or starts choosing on a list that chooses many, with a short
  vibration where the phone has one. The longpress module is the one reading of a hold, so a hold
  takes as long and ends on the same movement wherever it stands; a screen supplies only what it
  means there.
- **A finger that moves while it is held is not holding.** Before the half second is up the press
  ends, opening nothing, as soon as it slides more than ten pixels from where it landed, what it
  stands on starts to scroll, it lifts, a second finger lands, or the browser takes the touch for a
  gesture of its own. A scroll that sets off slowly and stops with the finger still down stays a
  scroll.
- **A finger that lands on something still gliding from a flick is stopping it,** not pressing.
- **A scroll is something moving.** The browser reports a scroll now and then that moves what it
  scrolls by less than half a pixel, a box settling onto the screen's own pixels among them; such a
  report is no scroll, so it neither ends a press nor reads as a glide a finger lands on. The first
  report of a box the page has not seen scroll only says where it stands: a glide reports every frame,
  and its next report tells.
- **What a hold does once it has fired is the screen's.** A menu it opened stays open while the finger
  moves on or lifts (`useHoldMenu`); a hold on a choosing list drags the choice along the rows it
  passes (`useDragSelect`).
- **Where a hold opens a menu, a finger never selects words.** On such a surface a finger's press
  takes no text selection and brings up no menu of the phone's own. A mouse selects as ever, and a
  field inside keeps its caret for either.

## Tooltips

- **Words that say more than what they stand on go through one shared tooltip** (`HintTip`): a name
  cut short by its box, a number standing for something with a name, a mark whose meaning is its
  name. A screen says what it holds; how it comes up, where it stands, how wide it grows and how it
  goes are the tooltip's, stated once in the tooltip module.
- **A pointer brings it up on hover and the keyboard on focus,** including a focus landing on a
  control inside what it stands on. It grows out of what it stands on at `quick`.
- **A card whose face is one link laid over its words** reads its own cut line: a pointer on that
  face, or the keyboard's focus on its link, brings up the page's tooltip over the card's first cut
  line, as if it stood on the line itself.
- **A focus the keyboard did not bring brings up no tooltip.** Two arrivals are not the keyboard's:
  the focus a closing floating thing hands back to the control it was opened from, and the focus a
  floating thing takes up on its own as it opens, until the reader's next key or press: on its first
  control, on its close, on its own box or on the row its list stands chosen on, whenever it moves
  there. The first would leave that control's name standing over what the reader returned to; the
  second would stand a name over what just opened; either spends the reader's next Esc closing the
  name rather than the floating thing. Both are told by the overlays module alone, as the focus
  lands, and the shared tooltip and every page layer read both tells before anything else, since
  the browser's visible-focus tell names either focus the keyboard's once a key opened or closed the
  floating thing. A key moving the focus on from there, Tab or an arrow, is the keyboard's again.
  The same tell keeps the ring off the focus an opening floating thing takes up where no key opened
  it (`docs/design.md`, "Focus").
  The library's dialog close (`ShellClose`) also tells the shared tooltip which focus is the
  keyboard's where the browser's own tell cannot. The tooltip module's provider
  setting keeps every other tooltip the library draws from coming up for a focus the browser does
  not show as visible, once the host hands it to the library's app root (`docs/boundary.md`, "What the host owes"). The dialog close names itself on
  focus only where the page's own modality mark (`docs/design.md`, "Focus") names the keyboard and
  the focus came to it from a control of its own dialog. The browser's visible-focus tell cannot stand in, since it
  carries over from whatever the page last showed focused, and a dialog opened by a key is no more
  named by its opening focus than one opened by a press. The keyboard moving round the dialog onto
  that close, or a pointer hovering it, brings its name up as it does for any other control.
- **A finger has no hover.** Where a tap does nothing else, a tap brings it up; where a tap acts, a
  finger rests on it instead, by the one held finger, and lifting presses nothing. The next touch
  anywhere puts it away, and so does the resting finger moving on past the held finger's ten pixels
  while it is still down, as it does to drag what it rested on; a finger that moved on lifts as the
  drag's, and the next tap on what it stands on presses it.
- **Every tooltip a screen writes with the library's own name answers a held finger the same way.**
  The layer stands its own tooltip under that name: it draws the library's with everything the screen
  hands it, and a finger resting on what it stands on brings it up by the one held finger, lifting
  presses nothing, the next touch anywhere puts it away, and the finger moving on past the held
  finger's ten pixels while it is still down puts it away at once. A tooltip with no words, or switched
  off, holds nothing, and a tap presses what it stands on. The layer's own tooltips and page layers
  answer a finger themselves and draw the library's directly.
- **What a tap acts on is named the shared tooltip's way too:** an icon button through the layer's
  icon button, a choice of the view switch shown as its icon alone through the shared tooltip
  marked as standing on a press, and a button a host writes as markup, or the library draws inside a
  component of its own where the layer can stand nothing around it, through the markup button
  layer. The stylesheet draws no name of its own over any control.
- **A control a key presses names that key in its tooltip,** after its words, in the library's key
  marks; the shared tooltip and the layer's icon button take the keys to show beside the name.
- **A tooltip switched off comes up for nothing:** no hover, no focus, no tap and no resting finger opens it, so
  what it stands on is pressed as if no tooltip stood there. One standing as it is switched off goes at once, as
  when what it stands on starts to be dragged.
- **Its words wrap** inside a box no wider than a phone has room for.
- **It is drawn into the page's body,** unless what it stands on is inside an element taken to full
  screen, which is all the browser shows then: the caller names that element, to the shared tooltip
  and to the icon button alike, and the tooltip is drawn inside it.
- **A cut name names itself only where it is actually cut,** measured as the tooltip is about to come
  up.
- **It stands on what it names through a box of its own,** and marks that box each time it is drawn
  where the box holds one element and no words, so a row that lays out the controls it holds, as the
  toolbar does, reads the box as the control inside it.
- **A page layer names what it finds itself** (the page-tip module). Where what is named carries no
  component of the layer's to stand a tooltip on, one layer over the whole page finds it under the
  pointer, a keyboard focus or a held finger, and brings up the shared tooltip over it, standing in
  front of every dialog and notice. Each layer says only what it finds and what its words are; how
  the tooltip answers is the page tooltip's, the same for every layer, and a screen reader hears its
  words as they now read, however often they change while it stands:
  - A pointer waits the tooltip's usual moment, and moving on to another thing the layer names while
    one stands brings that one up at once. Leaving it, pressing anywhere or scrolling what holds it
    puts it away. Whether the layer still names it is asked again as the wait ends.
  - A keyboard focus brings it up at once and takes it away as the focus leaves. The focus a
    closing floating thing hands back, and the focus one takes up on its own as it opens, are no
    keyboard focus and bring up nothing.
  - A finger held on it brings it up by the layer's one held finger, beside whatever a row's own
    hold does, and lifting that finger presses nothing. What it holds selects no words, and the
    phone's own long-press menu over it is turned away. Sliding the finger, or the next touch
    anywhere, puts it away.
  - The host stands each layer once inside its app root, beside its pages (`docs/boundary.md`, "What
    the host owes").
- **Every line cut with an ellipsis shows whole, with nothing written for it** (`CutLineTip`, driven
  by the cut-lines module), a page layer: under the pointer, the line whose box ends its words in an
  ellipsis or clamps them to a count of lines and actually cuts them; under a keyboard focus, that
  line or the first such line inside what took the focus; under a finger, the line it holds. Its
  words are the line's whole words.
  - A line already inside a tooltip of its own is left to it, and a line that slides has none.
- **Every button a host writes as markup is named by its words alone** (`MarkupButtonTip`, driven by
  the markup-buttons module), a page layer. A button the layer draws no component for, such as a
  fenced block's copy button or a diagram's zoom buttons that the host's renderer writes into the
  text it draws, carries its name in `data-tooltip` beside its `aria-label` (`docs/boundary.md`,
  "Classes and keyframes"). So does a button the library draws inside a component of its own, handed
  the two attributes through the props that component passes on to it, as the date calendar's paging
  buttons are (see "Dates"). The layer finds such a button under the pointer, under a keyboard focus
  landing on it, or under a finger held on it, and its words are that name.
  - A tap presses the button and names nothing; a finger held on it names it instead.
  - The words follow the button's own: a name that changes while its tooltip stands is shown as it
    now reads, and a name a press changes, as the copy button saying it has copied, comes up over the
    button at once, by whatever pressed it. It goes as a tooltip brought up that way goes: a pointer
    leaving the button, the keyboard's focus leaving it, or the next touch anywhere.

## Floating things

- **Back clears what floats first.** With something floating over the screen — a dialog, a sheet, a
  drawer, a popover, a dropdown menu, a select's list, a context menu, a picture opened whole — the
  back gesture closes that first, one at a time from the top, and only with nothing to clear does the
  page move. The address stays, since what is open is not a place. The layers module hears the
  press in one of two ways, chosen once for the page:
  - Where the system's back is a close request the page can hear, as on Android in a browser with
    close watchers, each floating thing stands with a close watcher of its own and pushes nothing,
    so opening and closing one leaves the history exactly as it was, its length among it. Esc there
    stays the library's alone: while a floating thing stands, the key sends no close request on top
    of what the library does with it, so it never closes a second one under the first.
  - Everywhere else back is only a step through the page's history, so a floating thing pushes one
    entry on opening and takes it back on closing. The page stands again where it stood, but the
    entry it stepped back from stays ahead of it, one more in the history's length, until the next
    move forward replaces it; a browser offers no way to remove it.
  - A screen may register a state it entered as a layer too, so back leaves it the same way.
  - A choice that closes one floating thing and opens another in the same press pushes the new entry
    only once the old one's step back has landed.
  - A press that follows another close at once still closes what it was meant for: the thing just closed is
    still on the page while its leaving is drawn and takes the key for itself, so what stands under it is asked
    again once that one has gone. A floating thing the press itself raised is never that thing: what opened
    since the press began is the answer to it, even where the reader has already put it away, so the press
    asks nothing more.
  - Steps back are taken one at a time: where one press closes two floating things, the second step
    is asked for only once the first has landed. A step asked for while another is on its way is
    dropped by some browsers and read by the router as the reader's own press where it lands, and
    either leaves a floating thing standing with no entry of its own, so back would leave the page
    under it.
  - A floating thing that answers the press by asking first — a form's dialog holding changes — is
    not pressed again while the question stands: the question takes the next press of back as any
    floating thing does, and once it is answered, however soon after it opened, one that stays stands
    again with an entry of its own, so the next press of back asks again.
  - A form's dialog with no change, opened and left untouched, its change put back or just saved,
    closes at once by every way, back among them; what counts as a change is the Forms section's.
  - The focus handed back to the control a floating thing was opened from closes nothing.
  - Esc reaches what floats from every field in it, a date or a time field's segment among them:
    an untouched form's dialog closes, and one holding a change asks (the patch under `patches/`).
  - A tooltip naming a control of what the press closes is put away in the same press: it is asked
    first, and the floating thing is asked again before the press is over.
  - A choice that changes the page leaves its entry behind, and returning passes it.
  - Every step the module takes goes to the entry just below, by name where the history names its
    entries, so the entries a link inside a frame made are gone past with it.
  - Taking an entry back is the layer's own step, never a move of the reader's; a move begun while
    that step is landing waits for it.
- **Leaving a state the screen entered does not move the keyboard.** Nothing rebuilt on the way out
  takes the focus for itself; the focus goes back only where it was before the state was entered.
- **What opens over another stands over it.** The one opened last is drawn on top, takes the presses,
  and is the one back and a tap away close first. A floating thing is drawn into the page's body at the
  place its component took when it was set up, not when it opened, and the library gives none a
  stacking order of its own, so one set up ahead of what it is opened from would be drawn under it: a
  screen's dialog set up with the page and opened from a phone's drawer set up later, under the
  drawer's shade. The heights module, which the overlays plugin starts, gives each floating thing a
  height as it comes into the page: one more than anything standing after it in the body, and no less
  than anything standing before it. Nothing out of order is lifted at all; a list, a menu or a tooltip
  opened from a lifted dialog stands over the dialog, and a drawer opened from it over it again. The
  height is a mark and a rule of the module's own sheet, so the drawer library rewriting a dragged
  drawer's style does not take it away. A floating thing set up afresh each time it opens
  (`useOpenings`) lands after everything already standing with no height at all, as the picture viewer
  does.
- **What floats keeps what it holds until it is off the screen** (`useHeldWhileClosing`). Closing is
  animated — half a second for a sheet, a fifth for a dialog — so what it draws is not emptied on the
  press that closed it.
- **A dialog grows out of the control that opened it,** fading in while it grows from where the
  pressed control stands, and shrinking back into it as it goes. The control is the press made just
  before it opened. A dialog nothing was pressed for only fades. The dialog-origin plugin reads this
  for every dialog the library draws, so no screen says it. Where less movement was asked for, a
  dialog only fades.
- **A dialog that fills the screen stands and goes at once.**
- **A dialog keeps one padding inside it.** Its head, its body and its foot each keep 16 pixels on
  every side, at every width, so the foot's last button stands as far from the dialog's right edge as
  from its bottom, and the body's words start on the title's line. The layer's app configuration sets
  this on every dialog the library draws, so no screen sets it.
- **A dialog's close stands on its head's centre line.** The close is the last thing in the head's
  own row, at its end, rather than held to the dialog's corner, so it and the title share one centre
  line at every width. A title of two lines, or a title with its description under it, is centred
  as one block and the close against that block. A long title wraps 8 pixels before the close
  rather than running under it. The layer's app configuration sets this on every dialog the library
  draws, so no screen sets it.
- **What is not cleared** is a tooltip, and what grows inside the screen of its own accord instead of
  floating over it. A panel a press opened beside the screen is cleared, as below.
- **A panel beside the page closes to back too.** A screen registers it with a name, with whether the
  reader's own press put there what it shows, and with a value that changes when it shows something
  else. This is not the `BESIDE_PAGE` mark, which a floating thing of the library's carries.
  - An entry is pushed only for what a press showed. Shown again because the reader arrived at the
    page, it pushes none, and back goes where the reader came from.
  - Arriving at its entry again, by back or by a reload, it goes on with that entry.
  - Only a press that goes below its entry closes it. What the reader moved to above it, a tab or
    an address of the same screen, is taken back first; what floats over it closes first.
  - Closed any other way with its entry current, it takes the entry back, and the page keeps the
    address it had replaced meanwhile. With another entry current, it leaves its own behind.
  - Showing something else, it takes its entry back and pushes a new one, so what was followed
    inside the last one leaves no step.
  - An entry of its kind reached by back, forward or a reload that no panel claims once the screen is
    drawn is passed over.
  - Where the system's back is a close request, it stands with a close watcher whenever it is shown
    and touches no history.
- **No screen registers what the library floats.** The library marks each floating thing as a
  dismissable layer and says whether it stands open; the overlays plugin watches the page for those
  marks, so each becomes a layer the moment it opens and stops being one the moment it closes, on
  every screen. A screen registers only what the library does not draw.
- **A finger's tap away from what floats only closes it.** On a touch screen a tap outside the topmost
  floating thing closes that one and presses nothing under it. The one closed is the one topmost as
  the finger lands: where it has already closed by the time the finger lifts, a list put away by the
  focus leaving it, the tap is spent and what stood under it stays. A form's dialog holding changes
  answers the tap as it answers back: it asks once, and once the question is answered, however soon,
  it stands on with the entry it stood on and the next tap asks again. A mouse click away closes it and does what it points at.
- **The press that closes one is the press being handled.** An outside touch that has not become the
  press being handled closes nothing, so a button pressed inside a dialog does what it was pressed for
  rather than closing the dialog.
- **What floats over every layer is under none.** A region standing over whatever is open — the
  message pill over a dialog — carries the overlays module's `OVER_LAYERS` mark; a press, a tap or a
  focus there is outside no floating thing and closes nothing.
- **What floats while the page is being left takes no entry.** It is holding a navigation, a move of
  the router's own whose address has not moved yet, and an entry pushed for it would move at the same
  moment the navigation moves the history, leaving the address and the page saying different things.
  A question raised by back is not one: back is refused before it is asked. It carries the overlays module's `OFF_HISTORY` mark
  and is no layer of the back gesture; Esc and a press outside still close it.
- **One context menu at a time.** A right click elsewhere closes it before opening the menu of the
  place pressed, and a tap elsewhere only closes it.
- **Small dialogs stand in the middle; sheets are parts of the page.** On a narrow screen a sheet
  rising from the bottom is for a part of the page taken out and for a large dialog that is a screen
  of its own (`FULL_SHEET`, `SPLIT_HANDLE`). A dialog that is no part of the page is a centred modal at
  every width, centred on what can be seen, so a keyboard never covers it.
- **A dropdown stays inside the screen** (see Tab bar and toolbar).
- **What floats beside the page leaves the page in use.** A floating thing the library draws that the
  page stays usable under — a sheet that is no dialog — carries the overlays module's `BESIDE_PAGE`
  mark. It is a layer of the back gesture and Esc as any other, but a tap away from it is no tap away:
  it closes nothing and the tap does what it points at.

## Dragged like a picture-in-picture window

The floating-drag module (`useFloatingDrag`) is the one reading of a small thing floating over the
page that a pointer or a finger moves about, the way a picture-in-picture window is moved. Where the
thing stands, how far it may go and where it settles are the host's; telling a press from a drag,
following the pointer, the throw and the click a drag ends in are the module's.

- **A press becomes a drag only once it has travelled:** past four pixels for a mouse, six for a
  pen and ten for a finger, the distance a phone reads a touch as moving by and the one that ends a
  held finger, so one press is never both a hold and a drag. Only the primary pointer's main button
  moves it.
- **A press that never travelled presses what it stands on; a drag never does.** The click a drag
  ends in is swallowed, while a click the keyboard makes carries no pointer and is passed on.
- **Dragged, it follows the pointer on no clock of its own,** held between the edges the host reads
  as the drag begins.
- **Let go, it settles where the host says.** The module hands over where it was let go and how fast
  it was moving sideways at the end. A thing that settles on a side settles on the side its centre is
  nearer to once fifteen hundredths of a second of that speed are carried on, so a quick throw toward
  one side settles it there.
- **It glides from where it was let go to where it settles,** at `pop` with the `enter` easing, and
  stands there at once where less movement was asked for.
- **What it moves takes no gesture of the browser's own:** a finger dragging it never scrolls or
  zooms the page, and while a press on it is held the browser starts no drag of its own of a link or
  a picture inside it, which would take the pointer away mid-drag.

## A window beside the page

`FloatingWindow` holds a part of a screen taken out of the screen's flow, floating over it while the
screen behind stays in use: read, scrolled, pressed and written in. It is no dialog. It draws no
shade, holds no focus captive, and a press, a tap or a focus outside it closes nothing. Its title, its
body and what its pill shows are the host's; how it moves, where it stands and how it folds are the
component's.

- **On a wide screen it is a window** at a place and a size of its own.
  - **It is drawn into the app's own root, after the app's screens,** so it stands over every screen
    and under everything the library floats — a dialog, a sheet, a menu, a popover, a tooltip, the
    message pill — whenever that opens, since those are drawn after the app. The app names its root
    only once its first drawing is done, so a window set up in that first drawing reads the root then.
  - **Its title bar moves it:** a pointer or a finger dragging the bar, and the arrow keys once the
    bar holds the keyboard's focus, a step of 16 pixels and 64 with Shift. The bar shows the shared
    ring where the keyboard put the focus there. A press on a control inside the bar is that control's
    and moves nothing.
  - **Its trailing foot corner sizes it,** dragged or moved by the arrow keys the same way, between a
    floor the host names — 320 by 240 pixels where it names none — and what is visible less the
    gutter. The corner names itself in the shared tooltip.
  - **It never stands outside what is visible.** It keeps a 16-pixel gutter inside the visible part of
    the window on every side: a drag stops at the edge, and a window narrowed, or a keyboard laid over
    the page's foot, moves it back into view and shrinks it where moving is not enough. The visible
    part is the browser's visual viewport, so a keyboard counts.
  - **Its place and size are kept per browser** under the name the host gives it and the width class
    the window stands in — narrower than 1,024 pixels, narrower than 1,536, or wider — so a wide desk
    and a narrowed window each keep their own. They are kept in the browser's storage, written as the
    reader lets go of a move or a size; a storage that refuses is read as nothing kept and written to
    in vain, and the window stands all the same.
  - **Where nothing is kept for its class it stands at its first place:** at the default size the host
    names — 400 by 520 pixels where it names none — inside the area the host names, the visible window
    where it names none, at that area's top trailing corner a gutter in from both edges, and never
    taller than three fifths of the area, so the foot of what the area shows stays clear.
- **On a narrow screen it is a sheet,** under the screen module's narrow query, risen from the bottom
  edge as the library's drawer with no shade and its handle at its head, carrying the `BESIDE_PAGE`
  mark.
  - It stands at one of two heights: short, 45% of the visible height, and tall, 90%. Dragging the
    handle moves between them, and the button at the header's end, named expand or collapse in the
    shared tooltip, sets the other; dragging below the short height folds the sheet. The height is kept as the
    window's place is, under the narrow class.
  - It covers what stands at the screen's foot while it stands; folding it gives that back.
- **Folded, it is a pill:** one small button showing what the host gives it and named by the host's
  words in the shared tooltip, which a finger reads by resting on it. A press unfolds the window. The
  pill is dragged like a picture-in-picture window (「Dragged like a picture-in-picture window」), by
  a pointer or a finger, and a drag never unfolds it.
  - On a wide screen it stands at the top trailing corner of the place the window stood, so the
    window unfolds out of it to where it was. Dragging the pill moves that place with it, between
    the edges a drag of the title bar keeps, so the pill goes as far as the window's corner may and
    the window unfolds where the pill was left. The place is kept as a move of the title bar keeps
    it.
  - On a narrow screen it first stands at the screen's leading foot, above the room the host says
    its foot keeps — an input bar, say. Dragged, it stays a gutter in from every edge of what is
    visible, inside the area the host names where it names one and above that foot; let go, it
    settles on the nearer side, left or right, at the height it was let go at. The side and the
    height are kept in the browser's storage under the window's name, apart from the sheet's height,
    and a pill never dragged stands at its first place. A visible part too short for the height kept
    shows it as low as it allows.
- **Folding is the window's own close.** The close button at its header's end, Esc pressed inside it
  and the back gesture fold it; it stands as a layer of the gesture while it stands unfolded. Whether it
  stands unfolded is the host's to hold, so a host may unfold it again when something new arrives in it.
- **How it moves.** It unfolds out of its pill and folds back into it, fading and growing from the
  pill's place and shrinking into it, at `pop`; standing up with no press behind it, it only fades.
  Dragged or sized, it follows the pointer and moves on no clock of its own. Where less movement was
  asked for, it fades where it stands. The sheet slides from its edge as every drawer does.

## Tables

- **The shared table** (`DataTable`) is the one table every screen draws rows in.
- **It scrolls sideways inside its own box** so no cell is cut; the page itself never scrolls
  sideways.
- **Column names are stuck.** Rows scroll within the box, so the column of the cell being read stays
  named above; a name stands over its own background, and pushed sideways it moves with its column.
- **Column names stand as tall as the row they meet.** In the body beside a side list they take the
  list head's height (`--bmo-list-head`, "Choosing from a side list"), so the line under them runs on
  from the line under the list's head; elsewhere they stand as tall as their words and padding.
- **Column widths move** (`ColumnResizeHandle`, the column-widths module). Dragging the right edge of
  a column's name, or pressing the arrow keys on that edge, widens or narrows that column. The first
  move holds every column at the width it stood at, so only the one moved changes. Another set of
  columns starts again at natural widths. Cell slots are told when widths are held.
  - A cell in a hand-held width is cut with an ellipsis, so the shared tooltip layer finds it and
    shows the whole value where it stands (`CutLineTip`).
  - The edge takes the shared focus ring, drawn inside its own edge because the table clips what
    stands past it; a pointer over it or a press on it widens and colours its line instead.
- **Rows may stand in labelled parts** (the table-sections module), each with a heading row; rows in
  no named part stand last.
- **A row that can be chosen** is pressed by pointer or by Enter.
- **Rows are parted by a line, and the last row of data draws none under it,** a list's foot standing
  after it included (`NextPageFoot`, docs/design.md, 「Lists」): the foot draws the line above itself only
  while it holds the incoming rows' placeholder or a failed page.
- **It stands in one of three layouts:** `fill`, the whole section it is in, its header held to the
  section's top and its sideways scrollbar on the section's floor however few its rows; `own`, the
  default, its own height among other content; or `dense`, the close grid of a record browser.
- **A screen may mark a row** with classes of its own, such as the one chosen, and may key rows itself
  where one row stands in two parts.
- **Its placeholder** (`DataTableSkeleton`) takes the same column names and the same layout, so the
  head stands at once and only the cells wait. It stands in the table's own box, at the table's own
  head and row heights and with the table's line under its head, so nothing moves when the rows land;
  at a narrow width the box scrolls sideways as the table's does, and no column name is cut.
  - A column whose name is not known yet waits with a bar in the head, in its own column.

## The error page

- **A page that cannot be shown is shown as the layer's error page, never the framework's.** The layer
  brings the app's error page, Nuxt's `error.vue` in its source folder, so every host extending the layer
  shows it for any error that stands in place of a page: a path no page answers, a refusal, a server's
  failure, on the server's first answer and in the browser alike. A host's own error page stands over the
  layer's. The app's root is not drawn while the error page stands, so the page stands the library's
  `UApp` of its own, handed the tooltip module's setting, and draws `ErrorScreen` filling the screen.
- **`ErrorScreen` says what happened as one of four cases,** read off the error's status by the
  error-page module: not found (404, 410), no permission (401, 403), unreachable (502, 503 and 504, and
  any error while the browser reports itself offline), and every other failure. Each case has its
  Material Symbols icon, its title, one line saying what happened and its second action; the status
  stands small above the title, as figures. A component that knows no status draws the failure.
- **A person never reads the error's own message or its stack.** Only in development does the page hold
  them, under a fold below the actions, in the monospace face, the message as the fold's summary.
- **Two actions, the second first and the primary last, at the right end of their row.** The primary
  goes to the app's start, the root of its base path unless the host hands the screen another path,
  clearing the error as it goes. The second goes back where the browser holds a page of this app to go
  back to, for not found and no permission, and loads the page again for unreachable and failure. Where
  the browser holds no such page the primary stands alone.
- **One block, centred on the screen both ways,** its words starting at its left edge, at most 448
  pixels wide, with the panel's own gutter of 16 pixels on a phone and 24 wider round it; a screen
  shorter than the block scrolls it. Its ground is the screen mode's own, in the light mode and the
  dark alike, and its words are the host's pack's (`docs/boundary.md`, "Wording keys"). The browser
  tab carries the case's title.

## An empty place

- **A screen, list, tab or table that holds nothing as a whole says so in one line drawn by `EmptyState`,**
  standing where its content would have stood; a panel, a side list and a dialog's pick are such places too.
  No screen draws an empty line of its own, the marked exception below aside, and no whole place stands
  silently empty.
- **A part that exists only once a person makes it says nothing while it is empty:** what they pinned, hid,
  marked a favourite or grouped themselves. Its title, its line, its dividing rule and its space are not drawn,
  in any state of the screen. It comes with its first item and goes with its last.
- **A part a screen can do without is hidden whole, its title with it, while it is empty** and all three
  hold: it is a titled part standing beside others, the person looking cannot fill it there, and its being
  empty is not what the screen is there to answer. Where any of them fails, a part nobody has to make keeps
  its line, as a settings list beside its add button does.
- **An empty part that is needed as a place to drop on** stands only while something is carried, and holds no
  words.
- **The line stands centred across the whole width of the container the content would fill,** in the
  muted colour and the small size, on one line. It is centred across that width at every width, so a
  phone centres it as a desk does. It takes the container's width and gives room back to anything
  standing beside it, so a container that lays its parts out in a row centres it too. A line of words
  longer than the width wraps; nothing is cut, since what would be cut is the reason the place is empty.
- **The words are the host's.** The layer keeps no sentence for a place being empty: the screen hands
  the line its pack gives for that place, already read. Where the reason differs — nothing there at
  all, or nothing the search left — the screen chooses between its lines and hands one.
- **Only the line is centred.** What an empty place shows besides its line — the button that fills it,
  the field that starts it — is the host's, drawn beside `EmptyState` and lined up by the host's own
  container.
- **A value with nothing in it is not an empty place.** A field, a cell or a record's part that holds no
  value keeps its own word for none, standing where the value would, on the line it belongs to.
- **The line stands for content that has landed and is not there.** A place still waiting on its first
  read keeps its skeleton, and a place whose read failed keeps its reason, not this line. A part that could not
  be read is not an empty one: it says its failure.
- **To check an empty part,** empty it: neither its title nor a line for none is on the screen or in the
  accessibility tree, and the space above and below is that of a list without the part. Every line for none that
  remains is an `EmptyState`, with the same space on its left as on its right, or carries the reason it differs.
- **The line is given equal space on both sides or none,** as `p-*`, `px-*` or `py-*`; a border or an outer
  margin goes on an element wrapping it.
- **The repository's quick checks hold the rule,** as far as a condition or a wording key says a place is
  empty. A place that differs on purpose says why in `<!-- empty-line: reason -->`, in English, right before
  the element; a comment with no reason, or with nothing to excuse, is a fault of its own.

## Skeletons and loading

- **`SkeletonBar`** is the one shimmering bar every placeholder is drawn from. It hides itself from
  assistive technology, stands still where less movement was asked for, and draws nothing before the
  browser has taken the page over. Its size is the caller's.
- **`SkeletonLine`** is one line of text not yet arrived, the whole line box with the bar inside it;
  **`SkeletonText`** is a passage of them with only the last line short.
- **`ContentSkeleton`** is the region: the busy status under a readable name (`common.status.loading`),
  a surface nothing can be pressed through, and repetitions of one piece the caller gives as its slot,
  never more than the region will hold.
- **`SkeletonStatus`** is the busy status alone, for a place kept inline.
- Only `SkeletonBar`, `ContentSkeleton` and `SkeletonStatus` draw a bar or a busy status. The painted plugin raises the flag the skeletons wait
  for once hydration ends (the loading module).
- **`LoadingImage` and `LoadingVideo`** keep a picture's or a video's place while it loads and say
  when it failed; **`ImageViewer`** opens a picture whole, zoomed by wheel, pinch, double press or its
  buttons; **`AudioPlayer`** plays a sound over its own waveform; **`VideoPlayer`** plays a video
  (see The video player).
- **A picture drawn small is drawn from a copy the host made near that size.** A browser shrinks a
  picture by halving it as many times as fit and sampling the rest with no filter, so a picture drawn
  between one and four times smaller than its file breaks into jagged edges, and no stylesheet setting
  changes that. `LoadingImage` takes the copies a host serves as an image's candidate list, each named by
  its width, and the width the picture is drawn at; the browser draws it from the first copy covering
  that width at the screen's density, and the address it was handed whole stays the picture's own, the
  one `ImageViewer` opens. Making the copies, and the widths they come at, is the host's. A picture
  handed no copies is drawn from its own file.
- **`AudioPlayer` asks nothing of its file until it is near the screen or played.** Near the screen the
  waveform is read, and the length is the one that read finds; only where it finds none does the sound's
  element ask the file for its length. From the start of the read until a length is known, or the
  element says it has none to give, the length's place stands as a skeleton. A player handed another
  address drops what it knew of the last one and starts again.
- **`AudioPlayer`'s waveform is the sound's own loudness,** read in the browser once the player comes
  near the screen. The file is fetched once per address and read no further than the waveform's
  fetch limit, whether or not the server says the length before it sends the bytes; the browser
  decodes it, at a low rate first so a long sound stays small in memory and at an ordinary rate where
  the low one is refused. The sound is cut into the waveform's even stretches, each standing at its
  root-mean-square loudness against the loudest.
  - Each bar is the mean of the stretches under it. The bars run from the sound's quiet end, the
    loudness under which the quietest tenth of the bars stand, to its loudest bar, so a voice spoken
    at an even loudness still shows its words and its pauses; no bar falls under the floor.
  - A sound not read yet, or one the browser cannot fetch or decode, stands every bar at the floor.
    In development the reason it was not read is logged once for its address.
- **`AudioPlayer`'s button** shows the play mark at rest, a spinner from the press until the sound is
  first heard — the element saying it plays, or its clock running on past where the press found it —
  and the pause mark from then until it stops. A stall for bytes while it plays leaves the pause mark
  standing, since a spinning button takes no press and the one press that must always work there is
  the one that stops it. A press the browser refuses, the end, a failure and a stop from elsewhere
  stand it at play again.
- **A held waveform holds the sound.** While a mouse or a finger holds it, the sound stands still, the
  accent and the clock stand at the held place, and the button does not change. Letting go plays on
  from there where it was playing and leaves it paused where it was paused. A cancelled or lost press
  does the same, the sound standing where it stood before the press.
- **`AudioPlayer`'s volume stands beside its download:** a button whose icon says how loud the players
  play opens a popover holding a mute toggle and a volume slider. The popover closes on a press away and
  on Escape, the focus going back to the button, and the keyboard reaches all of it: the toggle by Tab,
  the slider's steps by the arrows and its ends by Home and End. Both are named for a screen reader,
  the toggle by what it does next, and both are drawn in the layer's tokens.
  - Sliding to nothing mutes, and sliding up from it unmutes; the toggle mutes and unmutes, and
    unmuting a volume of nothing brings it back to half. A muted player's slider stands at nothing.
  - **The volume is the reader's, and one for the page.** Every player on a page plays at the same
    volume, and a change on one moves all of them. It is kept in the browser's storage under the layer's
    own name and stood on each player as it mounts; where storage cannot be read or written, the players
    start at full and the reader's choice holds for the page alone.
  - Where a browser holds the volume to the device's own, as a phone's may, the slider is not heard and
    the mute still holds.

## The audio player as an element

`AudioPlayer` also stands as a custom element, for a page that is no app of the layer's: a hosted page,
a page in a sandbox, a page a service writes. It is the same component, drawn and behaving as it does
on a screen.

- **One script carries it whole:** Vue, the component library's parts the player is built of, the
  player, its icons, its words' engine and its sheet. The page loads that script and nothing else;
  the script opens no connection of its own but the player's, so a page that may load only scripts
  over the web and fetch only its own address holds it.
- **It defines nothing until the page asks.** The script stands one global, `BmoAudioPlayer`, whose
  `define` takes the words the player says, keyed as a language pack keys them, the language they are
  in, and the element's name, `bmo-audio-player` where none is given. A name already defined is left
  as it stands.
- **What the element is told:** `src`, where the sound plays from; `download`, where it is taken to be
  saved, the same address where none is given; `name`, which names the player, the last part of the
  address where none is given; `size`, the stored size already said as the page says sizes; and
  `scheme`, `light` or `dark`, whatever the reader's system asks where none is given.
- **It stands in a shadow root of its own,** so the page's sheet and the player's never meet. What
  the layer's stylesheet states of the root it states of the element, and a face is left to the page,
  so the player takes the page's type. The custom properties the sheet registers are registered on
  the page as well, since a property is registered for the whole document or not at all.
- **The popover and the tooltips open inside the element,** on the ground marked with its scheme, so
  they take the same sheet and the same scheme as the player.
- **It answers `play` and `pause`** as an audio element does, so a page's own script moves it as it
  moved the audio element it stands for. A player that stands plays inside the call, so a press's leave
  to play holds; one just written plays once it stands. A pause on a player at rest does nothing.
- **The players of a page share one document head,** so a page holding many watches its head once.
- **One sound plays at a time across the page:** a player that starts stops every other element of
  its name.

## The video player

`VideoPlayer` plays a video in one of two sizes, chosen once by its host: the full player, and the still
a message holds, which opens the full player large.

- **The full player fills the box its host gives it,** on a black ground of its own whatever the
  theme, so its words and marks are fixed light ones. Under the picture stand its controls: the
  position bar with the time played and the length, play and pause, ten seconds back and forward, the
  next video where the host names one, mute and the volume slider, the subtitles where the video has
  any, the speed, turning the picture, the host's own controls and full screen. Each is an icon button
  named in the shared tooltip with the key that presses it, a finger's size on a touch screen. A menu or a tooltip opened
  in full screen stands inside the player, which is all the browser shows then.
- **A player short of room gathers its bar.** Narrower than the room every bar of actions needs
  before it stands them all (the action bar module), it leaves the volume slider off and gathers the
  subtitles, the speed, turning and the host's own controls into one more menu before full screen, so
  no control runs off its edge. It reads its own width, never the window's.
- **A host may stand controls of its own in the bar** (`PlayerControl`): each with its words, its mark
  and, where the host names one, the one key that presses it. Like full screen, a control that
  switches between two states names what a press does now, its words and mark changing with the
  state the host holds. They stand after turning the picture and before full screen, in the host's
  order, and a gathered bar holds each as a choice of its more menu. A press or its key hands the
  press to the host, which decides what it does. A host's key answers as the player's own keys
  answer, and a key the player answers itself is never a host's.
- **The controls come and go.** Before the first play they stand under one large play mark over the
  picture. While it plays they stand for two and a half seconds after the pointer last moved, a press
  or a focus, and stay while a control holds the keyboard's focus. A mouse press on the picture plays
  or pauses, and a double press takes it to full screen. A finger's tap shows hidden controls and
  hides standing ones: the press is read on its way down through the player, before the gesture
  reader brings the controls itself, so the tap that brought them does not hide them.
- **A held position holds the video.** While the position bar is held, by a mouse or a finger, or a
  finger drags the picture sideways, playback stands still: the thumb, the picture and the clock stand
  at the held place, the controls stay and the button does not change. Letting go plays on from there
  where it was playing and leaves it paused where it was paused; a cancelled or lost press does the
  same. A held place stops just short of the end, so no video ends or gives way to the next while it
  is held.
- **A finger on the picture** takes the player's gestures. A double tap on its left or right half
  skips ten seconds back or forward; a held finger, by the layer's one long press, plays at twice the
  chosen speed, never under two nor over four times, until it lifts; a horizontal drag moves the
  position as the finger travels, the picture's width spanning the whole length; a vertical drag sets
  the picture's brightness on the left half and the volume on the right. A drag keeps the direction
  it first went. Each shows a cue over the picture that lingers a moment after the finger lifts, and
  a screen reader hears what it did once it has ended. A mouse drag moves nothing.
- **The keys:** space or k plays and pauses, the left and right arrows skip five seconds and j and l
  ten, the up and down arrows move the volume a tenth, f takes it to full screen, m mutes, c turns the
  subtitles off and back to the last one shown, r turns the picture, and a host's control answers its
  own key. They answer while the full
  player stands, except a key a field or a control keeps for itself. Each control a key presses names
  that key in its tooltip; the arrows, which no control stands for, are named on the volume and the
  position bars to a screen reader.
- **The next video can follow on its own** where the host names one and asks for it. A video of ten
  minutes or more then offers it on a card in the picture's top trailing corner, clear of the controls
  and the subtitles, from thirty seconds before its end (thirty-five for a video of forty minutes or
  more, forty for fifty or more): the next video's words, the seconds left turning down, and two
  buttons, cancel and play now. Play now and the end of the video each tell the host the next was asked
  for; cancel takes the card away and lets the video end where it is, and moving back before the card's
  moment brings it back. A video shorter than ten minutes asks for the next as it ends, with no card.
  Where the host does not ask, the video ends and only says so.
- **Full screen is left as it was entered or by going back:** by its button, by f, by Escape, and by
  the back gesture, which the player's full screen answers as a layer of its own (the layers module):
  it leaves full screen and the page stays where it stands.
- **Nothing answers through a layer over it.** No key and no gesture reaches the player while a
  dialog, a drawer or a menu stands open over it. The layer the player itself stands in, as the
  dialog that shows it large, is not over it.
- **Turning the picture** goes to full screen and locks the screen to the other orientation where the
  browser can; where it cannot, as on a desktop or an iPhone, it turns the picture inside the player a
  quarter at a time, fitted to the player's box. Leaving full screen or the player gives the
  orientation back and stands the picture straight, and on a phone a second press does the same.
- **Subtitles are text tracks the host names,** each by a number of its own; the one shown is a model
  the host binds, and none shows unless the host says so. They stand above the controls while the
  controls stand, and at the picture's foot once they go.
- **What it tells its host:** where the video stands every five seconds while it plays, as it pauses,
  as the player goes and as the host hands it another video, and again as the page itself goes away,
  each named by what the video is to the host, since the screen may have moved on to another by then;
  that it ended; and that the next was asked for.
- **One player may stand from one video to the next.** A host that hands a standing player another
  video, by its source and what it is to the host, keeps the player where it stands: full screen, the
  volume and the speed stay, and the new video starts as a new player's would, from where the host
  says, playing where the host asks. A host that moves to the new video's own address first finds
  full screen's layer standing at that address, so going back leaves full screen there. What a host keeps of a position, where a video starts and which subtitle shows first
  are the host's.
- **One thing plays at a time.** The full player is one of the page's players: a video that starts
  stops every sound and video playing, and a sound that starts stops it. Its volume is the reader's
  one volume for the page, the audio player's.
- **The still** shows the video's first frame, read from a moment past the start so a phone draws it
  too, with a play mark over its middle in a button's corners, and the length at its top leading
  corner: 4px in from the corner, small corners, a dark translucent ground and light tabular figures.
  Only the file's length and size are fetched before it is pressed, and until the file first answers
  the picture's place stands as the layer's skeleton under the play mark. A file that refuses shows
  why in place of the play mark.
  - It has no corners or edge of its own. The box it stands in cuts it at that box's own corners, so
    in a message bubble the bubble's corners and edge are the only ones drawn.
  - Its picture stands at the video's own ratio, no taller than 20rem and no wider than the box it
    stands in, scaled to whichever bounds it first; a box fitted to what it holds, as a bubble is,
    takes that width. Where the host knows the shape the picture stands in it from the first frame,
    so nothing under it moves when the file answers; where it does not, it takes the shape the file
    says.
  - The still fills its box's width. Where the box is wider than the picture, as when a caption under
    a tall video is wider, the picture stands in the middle on the still's black ground, which runs
    to the box's edges.
- **A press on the still opens the full player large:** over the whole screen in a dialog headed by
  the video's name, with its close, playing from the start. The close, Escape and the back gesture
  close it. The keys and gestures answer there as anywhere, and its full screen button takes it to the
  browser's full screen. The still hands on everything the full player tells.
- **A host standing the still in a message** runs it to the bubble's edges as a picture runs, outside
  the bubble's inner room, and stands what the message says with it — a caption, the file's line —
  under it, inside that room.

## Artwork

- **A card's picture stands at one of a few shapes** (the artwork module): portrait, two wide by three
  high; landscape, sixteen by nine; and square. A picture's own shape is read from its width and
  height: landscape from four by three wide and wider, square from just over four by five, portrait
  under that. A row or a grid of cards takes one shape for every card, the one most of its pictures
  have, the first of landscape, portrait and square where two are as many, and the host's own where it
  knows none.
- **A picture is never cut or stretched** (`ArtworkFrame`). The frame stands at its shape and the
  picture stands whole inside it, as large as fits. Where the picture's shape is not the frame's, the
  room left round it is filled with the picture itself, blurred and drawn a little dim, under it; a
  picture of the frame's own shape fills it edge to edge. Where its size is known the frame decides
  this before the picture loads, and otherwise as it loads.
- **A card with no picture** stands as its kind's mark over its name, set as words in the frame on the
  raised ground, a few lines at most, so two such cards still read as two.
- **While its picture loads** the frame stands as the shared skeleton at its own shape; a picture that
  fails says so where it stood.
- **The frame draws no corners of its own:** it is cut to the corners the host gives it, by the box it
  stands in or a class handed to it. Anything a host lays on the picture — a bar of how far it was
  watched, a mark — stands inside it, cut the same way.

## Rows of cards

- **A row of cards** (`CardRow`) is a heading over one line of cards that scrolls sideways, the
  component library's carousel at its heart. Its heading names it and is its region's name; beside the
  heading stands, where the host gives it a place, a link that opens the whole row (*all*).
- **A pointer pages it.** Two icon buttons at the heading's trailing end page back and forward by
  what the row shows at once, each standing only while there is somewhere to go and named in the
  shared tooltip. A touch screen has neither: a finger swipes the row, and it glides as it is thrown.
  A drag of the mouse moves it too, and a press that ends a drag opens nothing.
- **The keyboard walks its cards** in their order, and a card the focus lands on is brought into
  view. A reader who asked for less movement sees each page stand at once.
- **The host gives the cards** and the width each stands at; the row keeps the library's own room
  between them. The cards of one row stand at one shape (「Artwork」), so they line up as one strip.

## Code and files

- **Code is coloured and viewed through the monaco module:** the language a name or a fence names,
  coloured runs for a block, a read-only code view and a source view. A fenced block in the host's
  rendered text stands in its own box that scrolls sideways, its copy button, at the size of the
  library's small square icon button, over its top right corner, and its language at its top left,
  centred on the button's line, where its fence names one (the code-copy and code-colour
  modules). A diagram fence is drawn as a figure (the diagram module), the source standing until it
  is drawn and where it cannot be. It is measured out of sight, so nothing of it shows before it
  stands in its figure. The figure stands whole in the column, never wider than it, and is
  zoomed and moved as a picture opened whole is: the wheel over it zooms around the pointer, two
  fingers pinch it, a drag moves it once zoomed, a double click zooms in at a point or back to
  fitting, and the zoom buttons beside it zoom out, zoom in and fit. A wheel with nothing left to zoom
  scrolls the page on.
- **A chart fence is drawn as a chart** (the chart module) from the Vega-Lite specification it
  holds, the source standing until it is drawn and where it cannot be. It draws only the rows its
  source carries, loads nothing, links nowhere and needs no `eval`. Every chart takes the layer's one
  look: the page's typeface and text colour, the hues a diagram's series take, numbers with their
  thousands separated, faint grid lines with no axis line or tick, rounded bar ends, lines two pixels
  wide, the legend over the plot and no frame round it. Its title and subtitle stand over it at its start as words that wrap. A chart of
  one view takes its column's width and follows it, its legend breaks into the columns that width
  holds, and the names under its bands stand level where each fits its band. Views set side by side
  or faceted keep the sizes of their cells and shrink to the column whole.
- **The editor's two code themes are its own with their background taken out** (the code-themes
  module), so a code view stands on the surface the host gives it, and every colour a token takes
  reads at 4.5:1 or better on a fenced block's ground, the muted surface, under every theme in both
  modes.
- **The file components** are a file's text in the read-only viewer (`FilesText`), a name renamed in
  place (`FilesNameField`), an upload's progress (`FilesProgress`), and the one question asked when a
  change would land on names already taken (`FilesConflictDialog`): replace, keep both, skip, or give
  the change up. A file's icon comes from the file-icons module, drawn from the Material Icon Theme
  set the layer brings as a dependency.
- **Text is put on the clipboard through the clipboard module,** which falls back to the browser's
  older copy where the clipboard API is refused, and answers whether the copy went through.

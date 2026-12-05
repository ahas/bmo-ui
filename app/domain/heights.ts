// What opens over another stands over it (`docs/components.md`, "Floating things"). The component
// library gives nothing it floats a stacking order of its own: each is a positioned box drawn into the
// page's body, and the one later among the body's children is drawn on top. Its nodes go in at the
// place its component took when it was set up, so a dialog set up with the page, ahead of a drawer a
// screen set up later, puts its nodes ahead of the drawer's and is drawn under the drawer it was opened
// from, the drawer's shade taking every press meant for it.
//
// Each floating thing is given a height here as its nodes come into the body: at least the height of
// everything standing before it, and one more than anything standing after it. Nothing out of order
// keeps its height of nought and is drawn as the library draws it; what lands ahead of something
// standing is lifted over it, and what opens from a lifted one later lands after it at its height, so
// a list, a menu or a tooltip opened from a lifted dialog stands over the dialog, and a drawer opened
// from it stands over it again. A height is a mark on the node and a rule of this module's sheet, so
// neither the drawer library, which rewrites a node's own style while a finger drags it, nor the
// library's popper, which writes its own stacking onto the node it floats, takes it away.

const HEIGHT = "data-floating-height";

// What stands in the body without being drawn.
const UNDRAWN = new Set(["SCRIPT", "STYLE", "LINK", "META", "TEMPLATE", "NOSCRIPT"]);

const heights = new WeakMap<Element, number>();
const ruled = new Set<number>();

let sheet: HTMLStyleElement | null = null;

// The rule that draws one height, written once.
function rule(height: number): void {
  if (ruled.has(height)) {
    return;
  }

  if (sheet === null) {
    sheet = document.createElement("style");
    document.head.append(sheet);
  }

  ruled.add(height);
  sheet.append(`[${HEIGHT}="${height}"]{z-index:${height}!important}`);
}

function heightOf(element: Element): number {
  return heights.get(element) ?? 0;
}

// Whether a child of the body is drawn in the order the body's children stand in: a positioned box
// that brings no stacking of its own. One that sets its own, such as a region standing over every
// layer, keeps it and is weighed against nothing here.
function inOrder(element: Element): boolean {
  if (UNDRAWN.has(element.tagName) || element.hasAttribute("hidden")) {
    return false;
  }

  if (heights.has(element)) {
    return true;
  }

  const style = getComputedStyle(element);

  return style.position !== "static" && style.zIndex === "auto";
}

function lift(element: Element, fresh: Set<Element>): void {
  let height = 0;
  let after = false;

  for (const other of Array.from(document.body.children)) {
    if (other === element) {
      after = true;
    } else if (!fresh.has(other) && inOrder(other)) {
      height = Math.max(height, heightOf(other) + (after ? 1 : 0));
    }
  }

  fresh.delete(element);

  if (height === 0 || !inOrder(element)) {
    return;
  }

  heights.set(element, height);
  rule(height);
  element.setAttribute(HEIGHT, String(height));
}

// The child of the body a node stands in, if it stands in one.
function rootOf(node: Node): Element | null {
  let at: Node | null = node;

  while (at !== null && at.parentNode !== document.body) {
    at = at.parentNode;
  }

  return at instanceof Element ? at : null;
}

// Lifts the given children of the body in the order they stand, each weighed against what stood before
// they came and what of them has been weighed already.
function liftAll(roots: Set<Element>): void {
  const order = Array.from(document.body.children).filter((child) => roots.has(child));

  for (const root of order) {
    lift(root, roots);
  }
}

function read(records: MutationRecord[]): void {
  const roots = new Set<Element>();

  for (const record of records) {
    if (record.type === "childList") {
      for (const node of Array.from(record.addedNodes)) {
        if (record.target === document.body && node instanceof Element && node.parentNode === document.body) {
          roots.add(node);
        }
      }
    } else if (record.target instanceof Element && record.target.hasAttribute("data-dismissable-layer") && record.target.getAttribute("data-state") === "open") {
      // A floating thing kept in the page while it is closed comes into view without coming in.
      const root = rootOf(record.target);

      if (root !== null) {
        roots.add(root);
      }
    }
  }

  liftAll(roots);
}

let watching = false;

export function watchHeights(): void {
  if (watching || import.meta.server) {
    return;
  }

  watching = true;

  new MutationObserver(read).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state"] });
}

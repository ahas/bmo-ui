// The library's tooltip stood by the layer's own under the library's name (`docs/components.md`,
// "Tooltips"): every tooltip a screen writes answers a held finger, with nothing written for it.

// The file the component library ships its tooltip in, wherever the install keeps the library.
const LIBRARY_TOOLTIP = /[\\/]@nuxt[\\/]ui[\\/]dist[\\/]runtime[\\/]components[\\/]Tooltip\.vue$/;

// A component as the app's component registry holds it.
export interface RegisteredComponent {
  filePath: string;
}

// Points every name the registry gives the library's tooltip at the layer's own, which draws the
// library's beneath it. Only what is imported moves: the types a host's screens are checked against
// stay the library's, since the layer's takes exactly what the library's takes.
export function standHeldTooltip(components: RegisteredComponent[], held: string): void {
  for (const component of components) {
    if (LIBRARY_TOOLTIP.test(component.filePath)) component.filePath = held;
  }
}

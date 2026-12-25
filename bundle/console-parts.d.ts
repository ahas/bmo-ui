import type { Plugin } from "vite";

// The types of the bundle build's parts, which are written in JavaScript beside this file.

/** The bundle's words, one file to a locale in `folder`, as one object keyed by the locale's code. */
export declare function readWords(folder: string): Record<string, Record<string, unknown>>;

/** The words written beside the module, as the service answers them. */
export declare function wordsAsset(words: Record<string, Record<string, unknown>>): Plugin;

/** A component of the component library, written `U<Name>`, at its own path in the library. */
export declare function libraryComponent(name: string): { name: string; from: string } | undefined;

/** A component of the layer at its own path in the layer. */
export declare function layerComponent(name: string): { name: string; from: string } | undefined;

/**
 * The names `nuxi prepare` declared for the app at `root`, each with where the bundle takes it, and the plugin that
 * fails the build where a file under `folders` names what a console does not share.
 */
export declare function declaredNames(options: {
  root: string;
  /** The folders of the app's own sources, from `root`. */
  folders: string[];
  /** The names the build answers itself, each with the path it is taken from. */
  imports?: Record<string, string>;
}): { imports: Map<string, string>; components: Map<string, string>; sharedOnly: Plugin };

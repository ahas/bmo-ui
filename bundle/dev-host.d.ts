// The types of the browser tests' host, which is written in JavaScript beside this file.

/**
 * Starts the dev app and waits until `screen` answers. `down` ends the dev host with every process it started,
 * then calls `stop`, which ends whatever stands in for the service.
 */
export declare function devHost(options: {
  /** The dev app's folder. */
  app: string;
  /** The variables the dev app reads beside the test's own. */
  env: Record<string, string>;
  /** The path of the screen waited for, such as `/notes`. */
  screen: string;
  /** The base path the dev app is served under, none where left out. */
  base?: string;
  stop: () => void | Promise<void>;
  answersMs?: number;
}): Promise<{ address: string; down: () => Promise<void> }>;

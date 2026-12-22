import { MARKS, harnessConfig } from "./harness.config.ts";

export default harnessConfig("choice", ["chevronDown", "search", "loading", "check"].map((name) => MARKS[name]!));

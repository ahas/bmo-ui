import { MARKS, harnessConfig } from "./harness.config.ts";

export default harnessConfig("share", [MARKS.loading!, MARKS.close!, MARKS.check!, MARKS.chevronDown!, MARKS.copy!], ["app/components/ShareDialog.vue", "app/components/ShellClose.vue"]);

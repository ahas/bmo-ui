import { MARKS, harnessConfig } from "./harness.config.ts";

export default harnessConfig("close-guard", [MARKS.loading!, "i-material-symbols-close"], ["app/components/SettingsDialog.vue", "app/components/QuestionDialog.vue", "app/components/ShellClose.vue"]);

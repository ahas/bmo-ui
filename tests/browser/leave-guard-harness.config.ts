import { MARKS, harnessConfig } from "./harness.config.ts";

export default harnessConfig("leave-guard", [MARKS.loading!, "i-material-symbols-close"], ["app/components/QuestionDialog.vue"]);

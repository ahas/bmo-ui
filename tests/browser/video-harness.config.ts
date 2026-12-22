import { MARKS, harnessConfig } from "./harness.config.ts";

export default harnessConfig("video", [MARKS.loading!, MARKS.close!, MARKS.check!], ["app/components/VideoPlayer.vue", "app/parts/VideoStill.vue", "app/components/ShellClose.vue"]);

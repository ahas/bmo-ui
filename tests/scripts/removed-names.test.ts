import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The removed-names command as the merge check runs it: in a layer's repository, over consumers' commits.

const script = new URL("../../scripts/removed-names.ts", import.meta.url).pathname;

let scratch = "";

beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), "bmo-ui-removed-test-"));
});

afterEach(async () => {
  await rm(scratch, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): string {
  const done = Bun.spawnSync(["git", "-c", "user.name=tester", "-c", "user.email=tester@example.invalid", ...args], { cwd, stdout: "pipe", stderr: "pipe" });

  if (!done.success) throw new Error(done.stderr.toString());

  return done.stdout.toString().trim();
}

/** Writes `files` into a repository, a null one removed, and commits them. */
async function commit(name: string, files: Record<string, string | null>): Promise<string> {
  const root = join(scratch, name);

  Bun.spawnSync(["git", "init", "--quiet", root]);

  for (const [path, text] of Object.entries(files)) {
    if (text === null) await rm(join(root, path));
    else await Bun.write(join(root, path), text);
  }

  git(root, "add", "-A");
  git(root, "commit", "--quiet", "-m", "change");

  return git(root, "rev-parse", "HEAD");
}

const LAYER = {
  "app/domain/bar.ts": "export const KEPT = 1;\nexport const GONE = 2;\nexport const UNREAD = 3;\n",
  "app/components/OldCard.vue": "<template><div /></template>\n",
  "shared/words.ts": "export const word = 1;\n",
  "shared/other.ts": "export const other = 1;\n"
};

/** The command's exit and printed lines, asked what `consumer`'s commit `at` reads of the layer since `since`. */
function ask(since: string, at: string): { code: number; lines: string[] } {
  const done = Bun.spawnSync(["bun", script], {
    cwd: join(scratch, "layer"),
    stdin: new TextEncoder().encode(JSON.stringify({ since, consumers: [{ name: "consumer", checkout: join(scratch, "consumer"), commit: at }] })),
    stdout: "pipe",
    stderr: "pipe"
  });

  return { code: done.exitCode, lines: done.stdout.toString().split("\n").filter((line) => line !== "") };
}

/** What the command answers for a layer changed by `change` and read by one consumer. */
async function removedBy(change: Record<string, string | null>, consumer: Record<string, string>): Promise<{ code: number; lines: string[] }> {
  const since = await commit("layer", LAYER);
  const at = await commit("consumer", consumer);

  await commit("layer", change);

  return ask(since, at);
}

const WITHOUT_GONE = { "app/domain/bar.ts": "export const KEPT = 1;\nexport const UNREAD = 3;\n" };
const APP = 'export default defineNuxtConfig({ extends: ["bmo-ui"] });\n';

describe("removed names", () => {
  test("names the file and line of each read of a removed name, at the commit it is handed", async () => {
    const since = await commit("layer", LAYER);
    const at = await commit("consumer", {
      "src/Screen.vue": '<template>\n  <div />\n</template>\n\n<script setup lang="ts">\nimport {\n  GONE as here\n} from "bmo-ui/app/domain/bar";\n</script>\n',
      "src/whole.ts": 'import * as bar from "bmo-ui/app/domain/bar.ts";\n\nexport const read = bar.GONE;\n',
      "src/kept.ts": 'import { KEPT } from "bmo-ui/app/domain/bar";\n'
    });

    await Bun.write(join(scratch, "consumer", "src/whole.ts"), "export {};\n");
    await commit("layer", WITHOUT_GONE);

    expect(ask(since, at)).toEqual({
      code: 1,
      lines: ["consumer: src/Screen.vue:7 uses bmo-ui/app/domain/bar#GONE", "consumer: src/whole.ts:3 uses bmo-ui/app/domain/bar#GONE"]
    });
  });

  test("passes a removal nothing reads, and an addition", async () => {
    const reader = { "src/kept.ts": 'import { KEPT, GONE } from "bmo-ui/app/domain/bar";\n' };

    const change = { "app/domain/bar.ts": "export const KEPT = 1;\nexport const GONE = 2;\n", "shared/more.ts": "export const more = 1;\n" };

    expect(await removedBy(change, reader)).toEqual({ code: 0, lines: [] });
  });

  test("finds a module removed whole", async () => {
    expect(await removedBy({ "shared/words.ts": null }, { "src/a.ts": 'export { word } from "bmo-ui/shared/words";\n' })).toEqual({
      code: 1,
      lines: ["consumer: src/a.ts:1 uses bmo-ui/shared/words#word"]
    });
  });

  test("finds a removed component written by tag or taken from the registry, not an app's own of its name", async () => {
    const gone = "bmo-ui/app/components/OldCard.vue#default";

    expect(
      await removedBy(
        { "app/components/OldCard.vue": null },
        {
          "web/nuxt.config.ts": APP,
          "web/app/pages/index.vue": "<template>\n  <div>\n    <LazyOldCard v-if=\"true\" />\n    <old-card />\n  </div>\n</template>\n",
          "web/app/taken.ts": 'import { OldCard } from "#components";\n',
          "own/nuxt.config.ts": APP,
          "own/app/components/OldCard.vue": "<template><div /></template>\n",
          "own/app/pages/index.vue": "<template><OldCard /></template>\n",
          "apart/index.vue": "<template><OldCard /></template>\n"
        }
      )
    ).toEqual({
      code: 1,
      lines: [`consumer: web/app/pages/index.vue:3 uses ${gone}`, `consumer: web/app/pages/index.vue:4 uses ${gone}`, `consumer: web/app/taken.ts:1 uses ${gone}`]
    });
  });

  test("ends 2 where it cannot read a file that names the layer", async () => {
    expect(await removedBy(WITHOUT_GONE, { "src/broken.ts": 'import { GONE from "bmo-ui/app/domain/bar";\n' })).toEqual({ code: 2, lines: [] });
  });
});

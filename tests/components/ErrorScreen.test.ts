import { describe, expect, test } from "bun:test";

// The error page, read from the files that ship (`docs/components.md`, "The error page").

const screen = await Bun.file(new URL("../../app/components/ErrorScreen.vue", import.meta.url)).text();

describe("the error screen", () => {
  test("draws the error's own message and stack in development alone", () => {
    expect(screen).toContain("const development = import.meta.dev;");
    expect(screen).toContain('<details v-if="development && (message || stack)"');
    // Neither stands anywhere else in the template.
    const template = screen.slice(0, screen.indexOf("</template>\n\n<script"));
    const outside = template.replace(/<details[\s\S]*<\/details>/, "");

    expect(outside).not.toContain("{{ message }}");
    expect(outside).not.toContain("{{ stack }}");
  });
});

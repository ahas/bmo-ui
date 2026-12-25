import { describe, expect, test } from "bun:test";

import { Refusal, sorted, Unreachable } from "../../app/domain/relay-failure";

// How what a fetcher threw is told apart (`docs/boundary.md`, "Domain modules").

describe("a failed call", () => {
  test("is a refusal carrying the service's status, code, words and body", () => {
    const refused = sorted({ response: { status: 409 }, data: { code: "taken", error: "the name is taken", held: 2 } }, [503]) as Refusal;

    expect(refused).toBeInstanceOf(Refusal);
    expect([refused.status, refused.code, refused.message]).toEqual([409, "taken", "the name is taken"]);
    expect(refused.data).toEqual({ code: "taken", error: "the name is taken", held: 2 });
  });

  test("is a refusal named by its status where the body says nothing", () => {
    const refused = sorted({ statusCode: 500, data: null }, []) as Refusal;

    expect([refused.status, refused.code, refused.message, refused.data]).toEqual([500, "failed", "500", {}]);
  });

  test("never landed where no status came, or one the screen reads as the service not there", () => {
    expect(sorted(new Error("offline"), [])).toBeInstanceOf(Unreachable);
    expect(sorted({ status: 0 }, [])).toBeInstanceOf(Unreachable);
    expect(sorted({ response: { status: 503 } }, [503])).toBeInstanceOf(Unreachable);
    expect(sorted({ response: { status: 503 } }, [])).toBeInstanceOf(Refusal);
  });

  test("stands as it is once sorted", () => {
    const refused = new Refusal(404, "gone", "gone");

    expect(sorted(refused, [])).toBe(refused);
  });
});

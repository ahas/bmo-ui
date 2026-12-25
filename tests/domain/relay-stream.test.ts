import { beforeEach, describe, expect, test } from "bun:test";
import { createApp, defineComponent, h } from "vue";

import { lenientStreamReading, strictStreamReading, useRelayStream } from "../../app/domain/relay-stream";

// A service's event stream through the relay (`docs/boundary.md`, "Domain modules"), the browser's `EventSource`
// stood in for.

class Stream {
  static readonly CLOSED = 2;
  static opened: Stream[] = [];
  readyState = 1;
  closed = false;
  onerror: (() => void) | null = null;
  private readonly listeners = new Map<string, (message: unknown) => void>();

  constructor(readonly address: string) {
    Stream.opened.push(this);
  }

  addEventListener(kind: string, listener: (message: unknown) => void): void {
    this.listeners.set(kind, listener);
  }

  send(type: string, data: string): void {
    this.listeners.get(type)!({ type, data, lastEventId: "7" });
  }

  refuse(): void {
    this.readyState = Stream.CLOSED;
    this.onerror!();
  }

  close(): void {
    this.closed = true;
  }
}

beforeEach(() => {
  Stream.opened = [];
  Object.assign(globalThis, {
    EventSource: Stream,
    useAppConfig: () => ({ bmoUi: { relayBase: "/relay" } }),
    useRuntimeConfig: () => ({ app: { baseURL: "/" } })
  });
});

const waited = () => new Promise((resolve) => setTimeout(resolve, 0));

function screen() {
  const events: unknown[] = [];
  let resets = 0;
  const app = createApp(
    defineComponent({
      setup() {
        useRelayStream("notes", {
          path: "/events",
          kinds: ["note.changed", "note.removed"],
          read: lenientStreamReading,
          onEvent: (event) => events.push(event),
          onReset: () => (resets += 1),
          reopenMs: 0
        });

        return () => h("p");
      }
    })
  );

  app.mount(document.createElement("div"));

  return { events, app, resets: () => resets };
}

describe("a screen's stream", () => {
  test("is opened at the service's path for its kinds, and hands on what reads", () => {
    const held = screen();
    const [stream] = Stream.opened;

    expect(stream!.address).toBe("/relay/notes/events?kinds=note.changed,note.removed");
    stream!.send("note.changed", JSON.stringify({ data: { id: "1" } }));
    stream!.send("note.removed", "not a body");
    expect(held.events).toEqual([{ kind: "note.changed", data: { id: "1" } }]);
    held.app.unmount();
    expect(stream!.closed).toBe(true);
  });

  test("is opened afresh after the service refused it, and the screen is told", async () => {
    const held = screen();

    Stream.opened[0]!.refuse();
    await waited();
    expect(Stream.opened).toHaveLength(2);
    expect(held.resets()).toBe(1);
    held.app.unmount();
  });

  test("is opened no more once the screen stops", async () => {
    const held = screen();

    Stream.opened[0]!.refuse();
    held.app.unmount();
    await waited();
    expect(Stream.opened).toHaveLength(1);
    expect(held.resets()).toBe(0);
  });
});

describe("the strict reading", () => {
  const read = strictStreamReading("notes", ["note.changed"]);
  const message = (type: string, data: string) => ({ type, data, lastEventId: "7" });

  test("answers the message's kind with its data", () => {
    expect(read(message("note.changed", `{"data":{"id":"1"}}`))).toEqual({ kind: "note.changed", data: { id: "1" } });
  });

  test("names the service, the kind and the event of one that does not read", () => {
    expect(() => read(message("other", "{}"))).toThrow("the notes stream sent an event that does not read: kind other, lastEventId 7");
    expect(() => read(message("note.changed", "{"))).toThrow("its body is not JSON");
    expect(() => read(message("note.changed", "null"))).toThrow("is not an object");
    expect(() => read(message("note.changed", `{"data":[]}`))).toThrow("is not an object");
  });
});

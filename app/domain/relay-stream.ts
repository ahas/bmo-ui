// A service's event stream as a screen reads it, through the console's relay. The browser resumes it after the last
// event it read; where the service no longer keeps the events since then it refuses the stream, and the screen opens
// it afresh and reads what it shows again.
import { onBeforeUnmount, onMounted } from "vue";

import { relayAddress } from "./relay";

// How long a stream the service refused waits before it is opened afresh.
export const STREAM_REOPEN_MS = 3_000;

export type StreamMessage = Pick<MessageEvent<string>, "type" | "data" | "lastEventId">;

// The event a message carries, or nothing where the screen passes it over.
export type StreamReading<Event> = (message: StreamMessage) => Event | undefined;

export interface RelayStream<Event> {
  // Where the service writes its stream, such as its events path.
  path: string;
  kinds: readonly string[];
  read: StreamReading<Event>;
  onEvent: (event: Event) => void;
  // Called each time the stream is opened afresh, since events may have passed unheard.
  onReset: () => void;
  reopenMs?: number;
}

export interface KindedEvent {
  kind: string;
  data: Record<string, unknown>;
}

// A reading that holds every message to the stream's shape: one of the screen's kinds whose body carries its data
// as an object. Any other is an Error naming the service, the message's kind and its `lastEventId`.
export function strictStreamReading(service: string, kinds: readonly string[]): StreamReading<KindedEvent> {
  return (message) => {
    const unread = (why: string, cause?: unknown): Error =>
      new Error(`the ${service} stream sent an event that does not read: kind ${message.type}, lastEventId ${message.lastEventId}: ${why}`, { cause });

    if (!kinds.includes(message.type)) throw unread("the kind is none the screen listens for");

    let envelope: unknown;

    try {
      envelope = JSON.parse(message.data);
    } catch (why) {
      throw unread("its body is not JSON", why);
    }

    const data = envelope !== null && typeof envelope === "object" ? (envelope as { data?: unknown }).data : undefined;

    if (data === null || typeof data !== "object" || Array.isArray(data)) throw unread("its `data` is not an object");

    return { kind: message.type, data: data as Record<string, unknown> };
  };
}

// A reading that takes a message as far as it goes: the body's kind and data where it names them, else the
// message's own kind and the whole body. A body that is not JSON, or `null`, is passed over, since the next
// event says where things stand.
export function lenientStreamReading(message: StreamMessage): { kind: string; data: unknown } | undefined {
  try {
    const envelope = JSON.parse(message.data) as { kind?: string; data?: unknown };

    return { kind: envelope.kind ?? message.type, data: envelope.data ?? envelope };
  } catch {
    return undefined;
  }
}

// Calls `onEvent` with each event the reading answers while the screen holding it stands. A reading that throws is
// the screen's fault to show, so it is not caught here.
export function useRelayStream<Event>(service: string, stream: RelayStream<Event>): void {
  const { path, kinds, read, onEvent, onReset, reopenMs = STREAM_REOPEN_MS } = stream;
  let source: EventSource | null = null;
  let reopening: ReturnType<typeof setTimeout> | null = null;
  let standing = false;

  function heard(message: MessageEvent<string>): void {
    const event = read(message);

    if (event !== undefined) onEvent(event);
  }

  function open(): void {
    source = new EventSource(relayAddress(service, `${path}?kinds=${kinds.join(",")}`));

    for (const kind of kinds) source.addEventListener(kind, heard);

    source.onerror = () => {
      if (source?.readyState !== EventSource.CLOSED || !standing) return;

      source = null;
      reopening = setTimeout(() => {
        reopening = null;

        if (!standing) return;

        open();
        onReset();
      }, reopenMs);
    };
  }

  onMounted(() => {
    standing = true;
    open();
  });

  onBeforeUnmount(() => {
    standing = false;
    source?.close();
    source = null;

    if (reopening !== null) clearTimeout(reopening);
  });
}

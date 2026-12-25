// A screen's call to a service and what its failure is: a refusal the service gave, or a call that never landed.
// The fetcher is the screen's to hand in, so this module names no address and takes none.

export type Call = <T>(
  path: string,
  options?: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; query?: Record<string, string | undefined> }
) => Promise<T>;

// A call the service answered with a refusal: its status, its code and the body it sent.
export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly data: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

// A call that never reached the service: the network, or a status the screen reads as the service not there to ask.
export class Unreachable extends Error {}

// What a fetcher threw, sorted into a refusal, which names a fault of the call itself, and a call that never landed.
// `unreachable` holds the statuses that say the service was not there to ask. A failure already sorted stands.
export function sorted(error: unknown, unreachable: readonly number[]): Error {
  if (error instanceof Refusal || error instanceof Unreachable) return error;

  const failed = error as { response?: { status?: number }; status?: number; statusCode?: number; data?: Record<string, unknown> | null } | null;
  const status = failed?.response?.status ?? failed?.statusCode ?? failed?.status;

  if (typeof status === "number" && status > 0 && !unreachable.includes(status)) {
    const data = failed?.data !== null && typeof failed?.data === "object" ? failed.data : {};
    const code = typeof data.code === "string" ? data.code : "failed";
    const message = typeof data.error === "string" ? data.error : String(status);

    return new Refusal(status, code, message, data);
  }

  return new Unreachable(error instanceof Error ? error.message : String(error));
}

// What the server put in the failed response, or the caller's own wording when it said nothing.
export function failureText(error: unknown, fallback: string): string {
  const body = (error as { data?: { message?: unknown } } | null)?.data;

  return typeof body?.message === "string" && body.message !== "" ? body.message : fallback;
}

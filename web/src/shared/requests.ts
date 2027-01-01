/** A problem that can be shown to the person using the page. */
export class RequestError extends Error {
  readonly problems: string[];
  /** 0 means there was no answer at all. */
  readonly status: number;
  constructor(status: number, problems: string[]) { super(problems.join("\n")); this.status = status; this.problems = problems; }
}

/** A host or proxy answers with its own page, not JSON, when our server behind it is down. */
const withoutDetails = (status: number) =>
  status >= 500 ? "The server can’t be reached. Check your internet connection, or try again in a minute." : "The server gave an answer this page can’t read.";

const isProblemList = (body: unknown): body is { problems: string[] } =>
  typeof body === "object" && body !== null && "problems" in body && Array.isArray(body.problems);

/** fetch for our own server and editor: reads JSON and turns every failure into a RequestError. */
export async function request<T>(url: string, { json, ...init }: RequestInit & { json?: unknown } = {}): Promise<T> {
  const options: RequestInit = json === undefined
    ? init
    : { ...init, body: JSON.stringify(json), headers: { "content-type": "application/json" } };
  const res = await fetch(url, options).catch(() => { throw new RequestError(0, ["There is no answer from the server."]); });
  if (res.status === 204) return undefined as T;
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok || body === null) {
    throw new RequestError(res.ok ? 502 : res.status, isProblemList(body) ? body.problems : [withoutDetails(res.status)]);
  }
  return body as T;
}

export const problemsOf = (error: unknown): string[] =>
  error instanceof RequestError ? error.problems : ["Something went wrong. Reload this page and try again."];

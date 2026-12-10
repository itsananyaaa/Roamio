import "server-only";

export const ROAMIO_USER_AGENT =
  "Roamio/1.0 (+https://github.com/itsananyaaa/Roamio)";

export interface FetchJsonOptions extends RequestInit {
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function fetchJson<T>(
  url: string,
  options: FetchJsonOptions = {}
): Promise<T> {
  const {
    timeoutMs = 8000,
    maxRetries = 2,
    retryBaseMs = 350,
    headers,
    ...rest
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...rest,
        signal: controller.signal,
        headers: {
          "User-Agent": ROAMIO_USER_AGENT,
          Accept: "application/json",
          ...(headers ?? {}),
        },
      });

      if (!response.ok) {
        // Retry 429 and 5xx errors; fail fast on other 4xx
        const retryable = response.status === 429 || response.status >= 500;
        const err = new HttpError(
          response.status,
          `HTTP ${response.status} from ${new URL(url).hostname}`
        );
        if (!retryable || attempt === maxRetries) {
          throw err;
        }
        lastError = err;
      } else {
        return (await response.json()) as T;
      }
    } catch (err) {
      lastError = err;
      if (err instanceof HttpError && err.status !== 429 && err.status < 500) {
        throw err;
      }
      if (attempt === maxRetries) {
        throw err;
      }
    } finally {
      clearTimeout(timer);
    }

    const jitter = Math.floor(Math.random() * 150);
    const delay = retryBaseMs * Math.pow(2, attempt) + jitter;
    await sleep(delay);
  }

  throw lastError instanceof Error ? lastError : new Error("Upstream fetch failed");
}

// Global 1 request/second queue for Nominatim compliance
let nominatimTail: Promise<void> = Promise.resolve();
let lastNominatimAt = 0;

export function enqueueNominatim<T>(task: () => Promise<T>): Promise<T> {
  const next = nominatimTail.then(async () => {
    const elapsed = Date.now() - lastNominatimAt;
    if (elapsed < 1050) {
      await sleep(1050 - elapsed);
    }
    lastNominatimAt = Date.now();
    return task();
  });

  nominatimTail = next.then(
    () => undefined,
    () => undefined
  );

  return next;
}

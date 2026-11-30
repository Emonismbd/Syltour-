export interface SafeJsonOptions {
  retries?: number;
  retryDelayMs?: number;
  fallbackError?: string;
}

function isHtmlPayload(raw: string, contentType: string | null): boolean {
  const ct = (contentType || '').toLowerCase();
  const trimmed = raw.trim().toLowerCase();
  return (
    ct.includes('text/html') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head')
  );
}

export async function fetchJsonWithRetry<T>(
  url: string,
  init?: RequestInit,
  options: SafeJsonOptions = {}
): Promise<T> {
  const {
    retries = 1,
    retryDelayMs = 1200,
    fallbackError = 'Service is temporarily unavailable. Please try again in a moment.',
  } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, retryDelayMs));
    }

    try {
      const response = await fetch(url, init);
      const rawText = await response.text();
      const contentType = response.headers.get('content-type');

      if (isHtmlPayload(rawText, contentType)) {
        lastError = new Error(
          'Server is restarting or preview backend is temporarily unavailable. Please wait a few seconds and try again.'
        );
        if (attempt < retries) continue;
        throw lastError;
      }

      let parsed: unknown = null;
      if (rawText.trim().length > 0) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          lastError = new Error(
            response.ok
              ? 'Received an unexpected non-JSON response from the server. Please try again.'
              : `${fallbackError} (HTTP ${response.status})`
          );
          if (attempt < retries) continue;
          throw lastError;
        }
      }

      if (!response.ok) {
        const errMsg =
          typeof parsed === 'object' &&
          parsed !== null &&
          'error' in parsed &&
          typeof (parsed as { error?: unknown }).error === 'string'
            ? (parsed as { error: string }).error
            : `${fallbackError} (HTTP ${response.status})`;

        const transientHttp = response.status === 502 || response.status === 503 || response.status === 504;
        lastError = new Error(errMsg);
        if (transientHttp && attempt < retries) continue;
        throw lastError;
      }

      return parsed as T;
    } catch (err) {
      lastError =
        err instanceof Error ? err : new Error(fallbackError);
      if (attempt < retries && !(err instanceof Error && err.message.includes('API key is not configured'))) {
        continue;
      }
      throw lastError;
    }
  }

  throw lastError ?? new Error(fallbackError);
}

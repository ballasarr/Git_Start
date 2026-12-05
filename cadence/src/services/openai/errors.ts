/** An error returned by the OpenAI API (non-2xx), or a network failure (status 0). */
export class OpenAIError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly type: string | null;
  readonly param: string | null;

  constructor(
    message: string,
    opts: { status: number; code?: string | null; type?: string | null; param?: string | null },
  ) {
    super(message);
    this.name = 'OpenAIError';
    this.status = opts.status;
    this.code = opts.code ?? null;
    this.type = opts.type ?? null;
    this.param = opts.param ?? null;
  }
}

/** Builds an OpenAIError from an HTTP status and the (possibly non-JSON) response body. */
export function errorFromResponse(status: number, bodyText: string): OpenAIError {
  let message = bodyText.trim().slice(0, 500) || `HTTP ${status}`;
  let code: string | null = null;
  let type: string | null = null;
  let param: string | null = null;
  try {
    const body = JSON.parse(bodyText) as {
      error?: { message?: unknown; code?: unknown; type?: unknown; param?: unknown };
    };
    const e = body.error;
    if (e) {
      if (typeof e.message === 'string' && e.message) message = e.message;
      if (typeof e.code === 'string') code = e.code;
      if (typeof e.type === 'string') type = e.type;
      if (typeof e.param === 'string') param = e.param;
    }
  } catch {
    // Not JSON: keep the raw text.
  }
  return new OpenAIError(message, { status, code, type, param });
}

/**
 * True when the request failed because this model id is unknown, retired, or not enabled for the
 * key, so the next candidate model should be tried. Model names move fast; this keeps the app
 * working when a default goes away.
 */
export function isModelUnavailable(error: unknown): boolean {
  if (!(error instanceof OpenAIError)) return false;
  if (error.code === 'model_not_found') return true;
  if (error.status === 404) return true;
  const mentionsModel =
    error.param === 'model' || /\bmodel\b/i.test(error.message) || /deprecat/i.test(error.message);
  return (error.status === 400 || error.status === 403) && mentionsModel;
}

/** True when the request named a parameter this model does not accept (e.g. `prompt`). */
export function isUnsupportedParameter(error: unknown): boolean {
  if (!(error instanceof OpenAIError)) return false;
  if (error.status !== 400 || error.param === 'model') return false;
  return (
    error.code === 'unsupported_parameter' ||
    error.code === 'unsupported_value' ||
    /unsupported|not supported|unrecognized|unknown parameter/i.test(error.message)
  );
}

/** Short, speakable/user-facing summary. Never includes the API key. */
export function describeError(error: unknown): string {
  if (error instanceof OpenAIError) {
    if (error.status === 0) return `Network error: ${error.message}`;
    if (error.status === 401) return 'The OpenAI API key was rejected (401). Check it in Settings.';
    if (error.status === 429) return `OpenAI rate limit or quota reached (429): ${error.message}`;
    return `OpenAI error ${error.status}: ${error.message}`;
  }
  if (error instanceof Error) return error.message;
  return String(error);
}

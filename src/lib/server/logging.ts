import "server-only";

type LogValue = string | number | boolean | null | undefined;
type LogContext = Record<string, LogValue>;

const SENSITIVE_KEY =
  /pass(word)?|token|secret|key|email|phone|recipient|subject|message|name/i;

function redact(value: string) {
  return value
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[redacted-email]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .slice(0, 500);
}

function sanitize(context: LogContext) {
  return Object.fromEntries(
    Object.entries(context).filter(
      ([key, value]) =>
        !SENSITIVE_KEY.test(key) &&
        value !== undefined &&
        (typeof value !== "string" || value.trim().length > 0),
    ),
  );
}

export function logStructured(
  level: "error" | "warn" | "info",
  scope: string,
  message: string,
  context: LogContext = {},
) {
  const entry = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    scope,
    message,
    ...sanitize(context),
  });

  if (level === "error") console.error(entry);
  if (level === "warn") console.warn(entry);
  if (level === "info") console.info(entry);
}

export function logServerError(
  scope: string,
  error: unknown,
  context: LogContext = {},
) {
  const details =
    error instanceof Error
      ? {
          error_name: error.name,
          error_message: redact(error.message),
          error_code: (error as { code?: string }).code ?? undefined,
        }
      : { error_message: "Unknown error" };

  logStructured("error", scope, "Operation failed", { ...context, ...details });
}

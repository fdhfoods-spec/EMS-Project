import { ApiError } from "@/lib/server/api";

const APPROVED_AUTH_PATHS = new Set(["/auth/set-password", "/auth/callback"]);
const APPROVED_CALLBACK_NEXT_PATHS = new Set(["/auth/set-password"]);

export function getAppUrl(request: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}

function isApprovedPath(pathname: string) {
  return APPROVED_AUTH_PATHS.has(pathname);
}

export function resolveInviteRedirect(request: Request, redirectTo?: string) {
  const appUrl = getAppUrl(request);
  let appOrigin: string;

  try {
    appOrigin = new URL(appUrl).origin;
  } catch {
    throw new ApiError(500, "NEXT_PUBLIC_APP_URL is not a valid URL.");
  }

  const fallback = `${appOrigin}/auth/set-password`;
  if (!redirectTo) return fallback;

  let target: URL;
  try {
    target =
      redirectTo.startsWith("/") && !redirectTo.startsWith("//")
        ? new URL(redirectTo, appOrigin)
        : new URL(redirectTo);
  } catch {
    throw new ApiError(400, "Invalid invitation redirect URL.");
  }

  if (
    target.origin !== appOrigin ||
    !["http:", "https:"].includes(target.protocol) ||
    target.username ||
    target.password ||
    target.hash ||
    !isApprovedPath(target.pathname)
  ) {
    throw new ApiError(400, "Invitation redirect URL is not allowed.");
  }

  if (target.pathname === "/auth/callback") {
    const next = target.searchParams.get("next");
    const keys = Array.from(target.searchParams.keys());
    if (
      !next ||
      !APPROVED_CALLBACK_NEXT_PATHS.has(next) ||
      keys.some((key) => key !== "next")
    ) {
      throw new ApiError(400, "Invitation redirect URL is not allowed.");
    }
  }

  if (target.pathname === "/auth/set-password" && target.search) {
    throw new ApiError(400, "Invitation redirect URL is not allowed.");
  }

  return target.toString();
}

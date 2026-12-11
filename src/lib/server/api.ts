import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function handleRouteError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Invalid request.",
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const message =
    error instanceof Error ? error.message : "Something went wrong.";

  if (
    message.includes("not configured") ||
    message.includes("SUPABASE_SERVICE_ROLE_KEY")
  ) {
    return NextResponse.json({ error: message }, { status: 503 });
  }

  if (message === "OFFER_LINK_INVALID") {
    return NextResponse.json(
      { error: "This offer link is not valid." },
      { status: 404 },
    );
  }

  if (message === "OFFER_LINK_INACTIVE") {
    return NextResponse.json(
      { error: "This offer link has already been used or revoked." },
      { status: 410 },
    );
  }

  if (message === "OFFER_LINK_EXPIRED") {
    return NextResponse.json(
      { error: "This offer link has expired." },
      { status: 410 },
    );
  }

  if (message === "OFFER_NOT_AWAITING_RESPONSE") {
    return NextResponse.json(
      { error: "This offer is no longer awaiting a response." },
      { status: 409 },
    );
  }

  console.error(
    JSON.stringify({
      level: "error",
      scope: "api",
      name: error instanceof Error ? error.name : "UnknownError",
      code: (error as { code?: string } | null)?.code,
    }),
  );
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 },
  );
}

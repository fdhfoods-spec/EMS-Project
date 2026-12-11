import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isSupabaseConfigured, supabaseConfig } from "@/lib/supabase/config";

export async function middleware(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    supabaseConfig.url,
    supabaseConfig.anonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const workspacePaths = [
    "/workspace",
    "/team",
    "/attendance",
    "/leave",
    "/onboarding",
    "/challenges",
    "/ideas",
    "/connect",
    "/digital-id",
    "/settings",
    "/admin",
  ];
  const isWorkspace = workspacePaths.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  if (isWorkspace) {
    if (!user) {
      const login = NextResponse.redirect(new URL("/login", request.url));
      response.cookies
        .getAll()
        .forEach((cookie) => login.cookies.set(cookie.name, cookie.value));
      return login;
    }

    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, employment_status, account_status")
        .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
        .limit(1)
        .maybeSingle();

      const isActiveAdmin =
        profile?.role === "admin" &&
        profile.employment_status !== "archived" &&
        profile.account_status !== "disabled";

      if (!isActiveAdmin) {
        const workspace = NextResponse.redirect(
          new URL("/workspace?error=admin_required", request.url),
        );
        response.cookies
          .getAll()
          .forEach((cookie) => workspace.cookies.set(cookie.name, cookie.value));
        return workspace;
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

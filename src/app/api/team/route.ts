import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ employees: [] }, { status: 401 });
    }

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .neq("employment_status", "archived")
      .order("updated_at", { ascending: false });

    return NextResponse.json({ employees: data });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

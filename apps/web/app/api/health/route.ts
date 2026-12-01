import { createClient } from "@supabase/supabase-js";
import { connection, NextResponse } from "next/server";

const HEADERS = { "Cache-Control": "no-store" };

// Used by the uptime monitor. Answers 200 only when the database replies.
export async function GET() {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return NextResponse.json(
      { ok: false, db: "not configured" },
      { status: 503, headers: HEADERS },
    );
  }

  const started = Date.now();
  try {
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const { error } = await supabase
      .from("games")
      .select("id")
      .limit(1)
      .abortSignal(AbortSignal.timeout(5000));

    if (error) throw new Error(error.message);
    return NextResponse.json(
      { ok: true, db: "up", ms: Date.now() - started },
      { headers: HEADERS },
    );
  } catch (error) {
    // The reason stays in the server log. The public answer says nothing about the setup.
    console.error("health: database check failed:", error);
    return NextResponse.json({ ok: false, db: "down" }, { status: 503, headers: HEADERS });
  }
}

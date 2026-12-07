import { NextResponse } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/rate-limit";
import { createSecretClient } from "@/lib/supabase/secret";

const bodySchema = z.object({ endpoint: z.string().min(10).max(1000) });
const HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!(await allow("push-unsubscribe", 20, 3600))) {
    return NextResponse.json({ ok: false }, { status: 429, headers: HEADERS });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400, headers: HEADERS });
  }

  const { error } = await createSecretClient()
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", parsed.data.endpoint);

  if (error) {
    console.error("push unsubscribe failed:", error.message);
    return NextResponse.json({ ok: false }, { status: 500, headers: HEADERS });
  }

  return NextResponse.json({ ok: true }, { headers: HEADERS });
}

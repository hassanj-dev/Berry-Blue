import { NextResponse } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/rate-limit";
import { createSecretClient } from "@/lib/supabase/secret";

// Only the real browser push services may be stored. The admin server later sends to every stored address,
// so a made-up address (for example one that points inside our own network) must never get in.
const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
];

function isPushServiceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port !== "") return false;
    return PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith("." + host));
  } catch {
    return false;
  }
}

const bodySchema = z.object({
  endpoint: z.string().max(1000).refine(isPushServiceUrl, "Unsupported push service."),
  keys: z.object({
    p256dh: z.string().min(10).max(200),
    auth: z.string().min(10).max(100),
  }),
});

const HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!(await allow("push-subscribe", 10, 3600))) {
    return NextResponse.json({ ok: false }, { status: 429, headers: HEADERS });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400, headers: HEADERS });
  }

  const { endpoint, keys } = parsed.data;
  const { error } = await createSecretClient()
    .from("push_subscriptions")
    .upsert(
      { endpoint, p256dh: keys.p256dh, auth: keys.auth, last_seen_at: new Date().toISOString() },
      { onConflict: "endpoint" },
    );

  if (error) {
    console.error("push subscribe failed:", error.message);
    return NextResponse.json({ ok: false }, { status: 500, headers: HEADERS });
  }

  return NextResponse.json({ ok: true }, { headers: HEADERS });
}

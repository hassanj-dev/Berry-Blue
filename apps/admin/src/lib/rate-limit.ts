import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createSecretClient } from "@/lib/supabase/secret";

// The visitor's address is stored only as a short hash, and the rows are short-lived.
async function visitorKey(): Promise<string> {
  const h = await headers();
  const ip =
    h.get("cf-connecting-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

// true = allowed. If the limiter itself fails the request is allowed, so a database problem
// can never lock the admin out (Supabase Auth has its own limits as a second layer).
export async function allow(name: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const { data, error } = await createSecretClient().rpc("check_rate_limit", {
      p_key: `${name}:${await visitorKey()}`,
      p_max: max,
      p_window_seconds: windowSeconds,
    });
    if (error) {
      console.error("rate limit check failed:", error.message);
      return true;
    }
    return data !== false;
  } catch (error) {
    console.error("rate limit check failed:", error);
    return true;
  }
}

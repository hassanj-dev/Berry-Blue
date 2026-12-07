import "server-only";
import * as webpush from "web-push";
import { createSecretClient } from "@/lib/supabase/secret";

// Needs these in apps/admin/.env.local (generate the pair once with: npx web-push generate-vapid-keys):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:support@berryblue.online), WEB_URL
// The same public key goes in the web app as NEXT_PUBLIC_VAPID_PUBLIC_KEY.

export type PushPayload = {
  title: string;
  body: string;
  // A path on the site ("/game/drift-kings") or a full https link.
  url: string;
  image?: string;
  tag?: string;
};

export type SendSummary = { total: number; sent: number; removed: number; failed: number };

const PAGE = 500;
const PARALLEL = 20;
const SEND_TIMEOUT_MS = 10_000;
// Auto "new game" alerts: at most this many per hour, so a bulk publish does not flood everybody.
const AUTO_LIMIT_PER_HOUR = 3;

let configured = false;

function configure(): boolean {
  if (configured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
  return true;
}

export function pushIsConfigured(): boolean {
  return Boolean(
    process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT,
  );
}

type Row = { id: string; endpoint: string; p256dh: string; auth: string };

export async function countSubscribers(): Promise<number> {
  const { count, error } = await createSecretClient()
    .from("push_subscriptions")
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function sendToAll(payload: PushPayload): Promise<SendSummary> {
  if (!configure()) throw new Error("VAPID keys are not set in the admin .env.local.");

  const supabase = createSecretClient();
  const message = JSON.stringify(payload);
  const summary: SendSummary = { total: 0, sent: 0, removed: 0, failed: 0 };

  // Newest first, page by page. A page is sent in small parallel groups.
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as Row[];
    if (rows.length === 0) break;
    summary.total += rows.length;

    const gone: string[] = [];
    for (let i = 0; i < rows.length; i += PARALLEL) {
      await Promise.all(
        rows.slice(i, i + PARALLEL).map(async (row) => {
          try {
            await webpush.sendNotification(
              { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
              message,
              { TTL: 86_400, timeout: SEND_TIMEOUT_MS, urgency: "normal" },
            );
            summary.sent += 1;
          } catch (error) {
            const status = (error as { statusCode?: number }).statusCode;
            // 404 / 410: the visitor removed the permission or the browser dropped it. Forget it.
            if (status === 404 || status === 410) gone.push(row.id);
            else summary.failed += 1;
          }
        }),
      );
    }

    if (gone.length > 0) {
      const { error: deleteError } = await supabase
        .from("push_subscriptions")
        .delete()
        .in("id", gone);
      if (deleteError) console.error("push cleanup failed:", deleteError.message);
      else summary.removed += gone.length;
    }

    if (rows.length < PAGE) break;
  }

  return summary;
}

function absolute(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  try {
    const url = new URL(path);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

// Called after a game is published. Never throws: a notification problem must not break publishing.
export async function notifyNewGame(gameId: string): Promise<void> {
  try {
    if (process.env.AUTO_NOTIFY_NEW_GAMES === "false") return;
    if (!pushIsConfigured()) return;

    const supabase = createSecretClient();

    const { data: game, error } = await supabase
      .from("games")
      .select("slug, title, thumbnail_url, is_published, notified_at")
      .eq("id", gameId)
      .maybeSingle();
    if (error || !game || !game.is_published || game.notified_at) return;

    const since = new Date(Date.now() - 3_600_000).toISOString();
    const { count } = await supabase
      .from("games")
      .select("id", { count: "exact", head: true })
      .gte("notified_at", since);
    if ((count ?? 0) >= AUTO_LIMIT_PER_HOUR) {
      console.warn("notifyNewGame skipped: hourly limit reached.");
      return;
    }

    // Claim the game first. If two publishes race, only one of them gets the row back.
    const { data: claimed } = await supabase
      .from("games")
      .update({ notified_at: new Date().toISOString() })
      .eq("id", gameId)
      .is("notified_at", null)
      .select("id");
    if (!claimed || claimed.length === 0) return;

    const summary = await sendToAll({
      title: "New game: " + String(game.title).slice(0, 60),
      body: "Play it free on BerryBlue. No download.",
      url: "/game/" + game.slug,
      image: absolute(game.thumbnail_url as string),
      tag: "new-game-" + game.slug,
    });
    console.info("notifyNewGame:", game.slug, summary);
  } catch (error) {
    console.error("notifyNewGame failed:", error instanceof Error ? error.message : error);
  }
}

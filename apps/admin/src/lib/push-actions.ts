"use server";

import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { countSubscribers, pushIsConfigured, sendToAll, type SendSummary } from "@/lib/push-send";

export type PushStats =
  { ok: true; subscribers: number; configured: boolean } | { ok: false; error: string };

export async function getPushStats(): Promise<PushStats> {
  await requireAdmin();
  try {
    return { ok: true, subscribers: await countSubscribers(), configured: pushIsConfigured() };
  } catch (error) {
    console.error("getPushStats failed:", error instanceof Error ? error.message : error);
    return { ok: false, error: "Could not read subscribers. Was the push SQL migration run?" };
  }
}

const sendSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(65, "Title is too long (65 max)."),
  body: z.string().trim().min(1, "Add a message.").max(150, "Message is too long (150 max)."),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((value) => {
      if (value.startsWith("/") && !value.startsWith("//")) return true;
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, "The link must be a site path like /game/drift-kings or a full https link."),
});

export type SendResult = ({ ok: true } & SendSummary) | { ok: false; error: string };

export async function sendNotification(raw: unknown): Promise<SendResult> {
  const admin = await requireAdmin();

  const parsed = sendSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  if (!pushIsConfigured()) {
    return { ok: false, error: "VAPID keys are not set in apps/admin/.env.local." };
  }

  try {
    const summary = await sendToAll({ ...parsed.data, tag: "manual-" + Date.now() });
    await writeAudit(admin.id, "push.send", "push", null, {
      title: parsed.data.title,
      url: parsed.data.url,
      ...summary,
    });
    return { ok: true, ...summary };
  } catch (error) {
    console.error("sendNotification failed:", error instanceof Error ? error.message : error);
    return { ok: false, error: "Sending failed. Check the server log." };
  }
}

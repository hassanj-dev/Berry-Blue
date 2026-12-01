"use server";

import { z } from "zod";
import { allow } from "@/lib/rate-limit";
import { createSecretClient } from "@/lib/supabase/secret";

export type ContactState = { ok: boolean; error?: string };

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  message: z.string().trim().min(5).max(4000),
});

export async function sendContact(_: ContactState, form: FormData): Promise<ContactState> {
  if (form.get("website")) return { ok: true }; // honeypot: bots fill this
  const parsed = schema.safeParse({
    name: form.get("name"),
    email: form.get("email"),
    message: form.get("message"),
  });
  if (!parsed.success) return { ok: false, error: "Please fill in all fields with a valid email." };

  // At most 5 messages per hour from one visitor.
  if (!(await allow("contact", 5, 3600))) {
    return { ok: false, error: "Too many messages. Please try again in an hour." };
  }

  try {
    const { error } = await createSecretClient().from("contact_messages").insert(parsed.data);
    if (error) {
      console.error("contact failed:", error.message);
      return { ok: false, error: "Could not send. Please try again." };
    }
    return { ok: true };
  } catch (error) {
    console.error("contact failed:", error);
    return { ok: false, error: "Could not send. Please try again." };
  }
}

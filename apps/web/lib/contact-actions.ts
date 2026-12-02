"use server";

import { z } from "zod";
import { sendEmail } from "@/lib/email";
import { emailTemplate } from "@/lib/email-template";
import { allow } from "@/lib/rate-limit";
import { createSecretClient } from "@/lib/supabase/secret";

export type ContactState = { ok: boolean; error?: string };

// Set to true to also email a confirmation to the visitor.
const SEND_CONFIRMATION = false;
const INBOX = "berrybluegames12@gmail.com";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  message: z.string().trim().min(5).max(4000),
});

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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
  } catch (error) {
    console.error("contact failed:", error);
    return { ok: false, error: "Could not send. Please try again." };
  }

  // Message is saved. Email is best-effort: a failure here must not fail the form.
  const { name, email, message } = parsed.data;
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br/>");
  const subjectName = name.replace(/[\r\n]+/g, " ").slice(0, 60);

  try {
    await sendEmail({
      to: INBOX,
      replyTo: email, // hitting Reply goes straight to the visitor
      subject: `New contact message from ${subjectName}`,
      html: emailTemplate({
        title: "New contact message",
        greeting: `<b>${safeName}</b> (${safeEmail}) wrote:`,
        body: `<p>${safeMessage}</p>`,
      }),
    });

    if (SEND_CONFIRMATION) {
      await sendEmail({
        to: email,
        subject: "We got your message",
        html: emailTemplate({
          title: "Thanks for contacting Berryblue",
          greeting: `Hi ${safeName},`,
          body: "<p>We received your message and will reply soon.</p>",
        }),
      });
    }
  } catch (error) {
    console.error("contact email failed:", error);
  }

  return { ok: true };
}

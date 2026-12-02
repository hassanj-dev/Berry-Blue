import { Resend } from "resend";

export async function sendEmail(opts: {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
  replyTo?: string;
}) {
  const resend = new Resend(process.env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: opts.from ?? "Berryblue <hello@berryblue.online>",
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    replyTo: opts.replyTo ?? "berrybluegames12@gmail.com",
  });

  if (error) throw new Error(error.message);
  return data;
}

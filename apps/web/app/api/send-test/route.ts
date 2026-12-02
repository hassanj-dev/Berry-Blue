import { connection } from "next/server";
import { Resend } from "resend";

export async function GET() {
  await connection(); // run on each request, never at build time

  const resend = new Resend(process.env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: "Berryblue <admin@berryblue.online>",
    to: "berrybluegames12@gmail.com",
    subject: "Test",
    html: "<p>Resend kaam kar raha hai!</p>",
  });

  if (error) return Response.json({ error }, { status: 500 });
  return Response.json({ data });
}

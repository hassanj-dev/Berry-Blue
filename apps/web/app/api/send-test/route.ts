import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function GET() {
  const { data, error } = await resend.emails.send({
    from: "Berryblue <admin@berryblue.online>",
    to: "berrybluegames12@gmail.com",
    subject: "Test",
    html: "<p>Resend kaam kar raha hai!</p>",
  });

  if (error) return Response.json({ error }, { status: 500 });
  return Response.json({ data });
}

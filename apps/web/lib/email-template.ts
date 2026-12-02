export function emailTemplate(opts: {
  title: string;
  greeting: string;
  body: string; // trusted HTML only (never raw user input)
  buttonText?: string;
  buttonUrl?: string;
}) {
  const button =
    opts.buttonText && opts.buttonUrl
      ? `<p style="margin:28px 0;">
           <a href="${opts.buttonUrl}"
              style="background:#2563eb;color:#ffffff;padding:12px 24px;
                     border-radius:6px;text-decoration:none;font-weight:600;">
             ${opts.buttonText}
           </a>
         </p>`
      : "";

  return `
  <div style="background:#f4f5f7;padding:32px 0;font-family:Arial,Helvetica,sans-serif;">
    <table align="center" width="100%" style="max-width:560px;background:#ffffff;
           border-radius:8px;padding:32px;">
      <tr><td>
        <h2 style="margin:0 0 16px;color:#111827;">${opts.title}</h2>
        <p style="color:#374151;font-size:15px;line-height:1.6;">${opts.greeting}</p>
        <div style="color:#374151;font-size:15px;line-height:1.6;">${opts.body}</div>
        ${button}
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:28px 0;" />
        <p style="color:#6b7280;font-size:12px;line-height:1.5;">
          Berryblue · berryblue.online<br/>
          Questions? Just reply to this email.
        </p>
      </td></tr>
    </table>
  </div>`;
}

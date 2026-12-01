import * as Sentry from "@sentry/node";

// Sentry stays off when SENTRY_DSN is not set.
const dsn = process.env.SENTRY_DSN;
if (dsn) {
  Sentry.init({ dsn, environment: process.env.APP_ENV ?? "production" });
}

// Sends a short text to a Discord (or Slack) webhook. Never throws: an alert must not break a job.
export async function notify(message: string): Promise<void> {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;
  const text = message.slice(0, 1900);
  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: text, text }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("Alert could not be sent:", error);
  }
}

// Use in the catch block of a job's main().
export async function reportFailure(job: string, error: unknown): Promise<void> {
  Sentry.captureException(error, { tags: { job } });
  await Sentry.flush(2000);
  await notify(
    `Worker job "${job}" crashed: ${error instanceof Error ? error.message : String(error)}`,
  );
}

"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Last safety net: used when the root layout itself fails.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          display: "grid",
          minHeight: "100dvh",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#0b0c10",
          color: "#fff",
        }}
      >
        <div style={{ textAlign: "center", padding: 16 }}>
          <h1>Something went wrong</h1>
          <p>Please reload the page.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}

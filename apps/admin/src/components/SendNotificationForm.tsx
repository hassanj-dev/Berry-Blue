"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { getPushStats, sendNotification } from "@/lib/push-actions";
import type { SendSummary } from "@/lib/push-send";

export function SendNotificationForm() {
  const [subscribers, setSubscribers] = useState<number | null>(null);
  const [configured, setConfigured] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<SendSummary | null>(null);
  const [pending, startTransition] = useTransition();

  function refresh() {
    getPushStats().then((stats) => {
      if (!stats.ok) {
        setError(stats.error);
        return;
      }
      setSubscribers(stats.subscribers);
      setConfigured(stats.configured);
    });
  }

  useEffect(refresh, []);

  function send() {
    setError("");
    setSummary(null);
    startTransition(async () => {
      const result = await sendNotification({ title, body, url });
      setConfirming(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSummary({
        total: result.total,
        sent: result.sent,
        removed: result.removed,
        failed: result.failed,
      });
      refresh();
    });
  }

  const ready = title.trim() !== "" && body.trim() !== "" && url.trim() !== "";

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <p className="text-sm text-muted">
        Subscribers: <strong className="text-foreground">{subscribers ?? "..."}</strong>
      </p>

      {!configured ? (
        <p role="alert" className="text-sm text-danger">
          VAPID keys are missing in apps/admin/.env.local, so nothing can be sent yet.
        </p>
      ) : null}

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">
          Title <span className="text-xs text-muted">({title.length}/65)</span>
        </span>
        <input
          value={title}
          maxLength={65}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="New game: Drift Kings"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">
          Message <span className="text-xs text-muted">({body.length}/150)</span>
        </span>
        <input
          value={body}
          maxLength={150}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Race, drift and beat your friends. Play free now."
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Opens this page</span>
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="/game/drift-kings"
          className={inputClass}
        />
      </label>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      {summary ? (
        <p className="text-sm">
          Sent to {summary.sent} of {summary.total}. Removed {summary.removed} dead subscriptions.
          Failed: {summary.failed}.
        </p>
      ) : null}

      {confirming ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">Send to {subscribers ?? "all"} people now?</span>
          <Button type="button" onClick={send} disabled={pending}>
            {pending ? "Sending..." : "Yes, send"}
          </Button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="cursor-pointer rounded-full border border-border px-3 py-1 text-xs hover:border-brand"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div>
          <Button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={!ready || !configured || subscribers === 0}
          >
            Send notification
          </Button>
        </div>
      )}
    </div>
  );
}

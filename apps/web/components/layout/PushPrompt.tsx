"use client";

import { useEffect, useState } from "react";
import { cx, focusRing } from "@/components/site/ui";
import { useConsent } from "@/lib/consent";

// Asks once, politely, if the visitor wants alerts about new games.
// It waits until the cookie banner has been answered, never asks again for 14 days after "Not now",
// and the browser's own permission window only opens after the visitor presses "Yes".
const DISMISS_KEY = "push-prompt-dismissed";
const SYNCED_KEY = "push-last-synced";
const SNOOZE_MS = 14 * 86_400_000;
const RESYNC_MS = 7 * 86_400_000;
const SHOW_AFTER_MS = 10_000;

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

// The browser wants the key as bytes, the env variable is base64url text.
function keyToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function supported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function readNumber(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

function writeNumber(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // storage blocked: the prompt may come back on the next visit, which is fine
  }
}

async function sendToServer(subscription: PushSubscription) {
  const response = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(subscription.toJSON()),
  });
  if (!response.ok) throw new Error(`subscribe failed: ${response.status}`);
}

type Phase = "hidden" | "ask" | "working" | "done" | "blocked";

export function PushPrompt() {
  const consent = useConsent();
  const [phase, setPhase] = useState<Phase>("hidden");

  const decided = consent !== undefined && consent !== null;

  useEffect(() => {
    // The service worker is registered in production only (see ServiceWorkerRegister).
    if (process.env.NODE_ENV !== "production" || !PUBLIC_KEY || !decided || !supported()) return;
    if (Notification.permission === "denied") return;

    // Already subscribed: quietly tell the server again now and then, so a renewed subscription is not lost.
    if (Notification.permission === "granted") {
      if (Date.now() - readNumber(SYNCED_KEY) < RESYNC_MS) return;
      navigator.serviceWorker.ready
        .then((registration) => registration.pushManager.getSubscription())
        .then(async (subscription) => {
          if (!subscription) return;
          await sendToServer(subscription);
          writeNumber(SYNCED_KEY, Date.now());
        })
        .catch(() => {});
      return;
    }

    if (Date.now() - readNumber(DISMISS_KEY) < SNOOZE_MS) return;

    const timer = window.setTimeout(() => setPhase("ask"), SHOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [decided]);

  if (phase === "hidden") return null;

  function notNow() {
    writeNumber(DISMISS_KEY, Date.now());
    setPhase("hidden");
  }

  async function allow() {
    if (!PUBLIC_KEY) return;
    setPhase("working");
    // Start waiting for the service worker now, while the permission window is open.
    const readyPromise = navigator.serviceWorker.ready;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        writeNumber(DISMISS_KEY, Date.now());
        setPhase(permission === "denied" ? "blocked" : "hidden");
        return;
      }
      // Show success right away; the subscription finishes in the background.
      setPhase("done");
      window.setTimeout(() => setPhase("hidden"), 3500);
      const registration = await readyPromise;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyToBytes(PUBLIC_KEY),
        }));
      await sendToServer(subscription);
      writeNumber(SYNCED_KEY, Date.now());
    } catch (error) {
      console.error("Push subscribe failed:", error);
      setPhase("hidden");
    }
  }

  return (
    <div
      role="region"
      aria-label="Game alerts"
      className="fixed inset-x-3 bottom-20 z-[79] sm:inset-x-auto sm:left-auto sm:right-4 sm:w-80 lg:bottom-4 lg:right-4"
    >
      <div className="rounded-xl border border-border bg-surface/95 p-3 shadow-xl backdrop-blur">
        {phase === "done" ? (
          <p className="text-sm font-medium">Done. We will tell you when a new game arrives.</p>
        ) : phase === "blocked" ? (
          <p className="text-sm text-muted">
            Alerts are blocked in your browser settings. You can allow them there any time.
          </p>
        ) : (
          <>
            <p className="text-sm font-semibold">Want alerts for new games?</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              We send a short notification when a new game is added. No spam, and you can turn it
              off in your browser at any time.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={notNow}
                disabled={phase === "working"}
                className={cx(
                  "h-8 flex-1 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition hover:border-brand hover:bg-brand/10 hover:text-brand active:scale-[0.98]",
                  focusRing,
                )}
              >
                Not now
              </button>
              <button
                type="button"
                onClick={allow}
                disabled={phase === "working"}
                className={cx(
                  "h-8 flex-1 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-60",
                  focusRing,
                )}
              >
                {phase === "working" ? "One moment..." : "Yes, alert me"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

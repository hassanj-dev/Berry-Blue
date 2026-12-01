"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cx, focusRing } from "@/components/site/ui";
import { getConsent, openCookieSettings, OPEN_EVENT, saveConsent, useConsent } from "@/lib/consent";

// Reject all and Accept all share one style on purpose: neither choice is made to look more attractive.
const choiceBtn = cx(
  "h-9 flex-1 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition hover:border-brand hover:bg-brand/10 hover:text-brand active:scale-[0.98]",
  focusRing,
);

const saveBtn = cx(
  "h-9 flex-1 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover active:scale-[0.98]",
  focusRing,
);

function Toggle({
  label,
  text,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  text: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (value: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-3 border-t border-border py-2">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked)}
        className="mt-0.5 size-4 accent-primary"
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs leading-snug text-muted">{text}</span>
      </span>
    </label>
  );
}

export function CookieConsent() {
  const consent = useConsent();
  const [reopened, setReopened] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);

  // The footer's "Cookie settings" button fires this event.
  useEffect(() => {
    const open = () => {
      const current = getConsent();
      setAnalytics(current?.analytics ?? false);
      setAds(current?.ads ?? false);
      setCustomizing(true);
      setReopened(true);
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  // undefined: not known yet. A saved choice and no reopen: nothing to show.
  if (consent === undefined) return null;
  if (consent !== null && !reopened) return null;

  function choose(nextAnalytics: boolean, nextAds: boolean) {
    saveConsent({ analytics: nextAnalytics, ads: nextAds });
    setReopened(false);
    setCustomizing(false);
  }

  return (
    <div
      role="region"
      aria-label="Cookie preferences"
      // Phone: full width above the bottom bar. Tablet: bottom-left corner.
      // Desktop (lg): moved right so it clears the 108px side rail.
      className="fixed inset-x-3 bottom-20 z-[80] sm:inset-x-auto sm:left-4 sm:w-[22rem] lg:bottom-4 lg:left-28"
    >
      <div className="rounded-xl border border-border bg-surface/95 p-4 shadow-xl backdrop-blur">
        <p className="text-sm font-semibold">Cookies on BerryBlue</p>

        {customizing ? (
          <>
            <div className="mt-2">
              <Toggle
                label="Essential"
                text="Theme, favorites, recently played, votes and this choice. Always on."
                checked
                disabled
              />
              <Toggle
                label="Analytics"
                text="Helps us understand how the site is used."
                checked={analytics}
                onChange={setAnalytics}
              />
              <Toggle
                label="Advertising"
                text="Lets us remember which ads you have seen, and allows ad partners."
                checked={ads}
                onChange={setAds}
              />
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" className={saveBtn} onClick={() => choose(analytics, ads)}>
                Save choices
              </button>
              <button
                type="button"
                className={cx(
                  "h-9 rounded-lg px-3 text-sm text-muted hover:text-foreground",
                  focusRing,
                )}
                onClick={() => (reopened ? setReopened(false) : setCustomizing(false))}
              >
                Back
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              We store your theme and favorites. With your permission we also use ads and analytics.{" "}
              <Link href="/cookie-policy" className="underline hover:text-foreground">
                Cookie Policy
              </Link>
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" className={choiceBtn} onClick={() => choose(false, false)}>
                Reject all
              </button>
              <button type="button" className={choiceBtn} onClick={() => choose(true, true)}>
                Accept all
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCustomizing(true)}
              className={cx("mt-2.5 text-xs text-muted underline hover:text-foreground", focusRing)}
            >
              Customize
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// Footer button: lets the visitor change their choice later.
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={openCookieSettings} className={className}>
      Cookie settings
    </button>
  );
}

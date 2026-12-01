import { useSyncExternalStore } from "react";
import { z } from "zod";

export const CONSENT_KEY = "cookie-consent";
export const OPEN_EVENT = "open-cookie-settings";
// Ask again after one year.
const MAX_AGE_MS = 365 * 86_400_000;

const schema = z.object({
  v: z.literal(1),
  analytics: z.boolean(),
  ads: z.boolean(),
  at: z.number(),
});

export type Consent = z.infer<typeof schema>;
export type ConsentChoice = Pick<Consent, "analytics" | "ads">;

const listeners = new Set<() => void>();
// Only used when localStorage is blocked: the choice lives until the tab closes.
let memory: Consent | null = null;
let lastRaw: string | null | undefined;
let lastValue: Consent | null = null;

function parse(raw: string | null): Consent | null {
  if (!raw) return null;
  try {
    const result = schema.safeParse(JSON.parse(raw));
    if (!result.success) return null;
    return Date.now() - result.data.at > MAX_AGE_MS ? null : result.data;
  } catch {
    return null;
  }
}

// null = the visitor has not chosen yet.
export function getConsent(): Consent | null {
  if (memory) return memory;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(CONSENT_KEY);
  } catch {
    // storage blocked: treated as "not chosen"
  }
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastValue = parse(raw);
  }
  return lastValue;
}

function emit() {
  for (const listener of listeners) listener();
}

function onStorage(event: StorageEvent) {
  if (event.key === CONSENT_KEY || event.key === null) emit();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function saveConsent(choice: ConsentChoice) {
  const value: Consent = { v: 1, analytics: choice.analytics, ads: choice.ads, at: Date.now() };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(value));
    memory = null;
  } catch {
    memory = value;
  }
  emit();
}

export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

// undefined = still loading (server / hydration), null = no choice yet, object = chosen.
export function useConsent(): Consent | null | undefined {
  return useSyncExternalStore<Consent | null | undefined>(subscribe, getConsent, () => undefined);
}

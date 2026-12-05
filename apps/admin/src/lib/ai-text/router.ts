import "server-only";
import type { z } from "zod";
import { createSecretClient } from "@/lib/supabase/secret";

// Text AI router: Gemini and Groq, many keys each, automatic switch on quota / error.
// Uses the tables ai_settings, ai_usage, ai_key_state and the function ai_record_attempt.
// The model name comes from ai_settings.models (set on the AI Models page), else from .env.local.
// Keys are read from the environment only. They never leave this file and are never logged.

export type TextProvider = "gemini" | "groq";
export const TEXT_PROVIDERS: TextProvider[] = ["gemini", "groq"];
const REQUEST_TIMEOUT_MS = 25_000;

export type KeyEntry = { provider: TextProvider; label: string; key: string; model: string };

export type Settings = {
  mode: string;
  textOrder: string[] | null;
  enabled: Record<string, boolean>;
  models: Record<string, string>;
};

export type GenerateOk<T> = { ok: true; data: T; provider: TextProvider; keyLabel: string };
export type GenerateFail = { ok: false; error: string };

class ProviderError extends Error {
  constructor(
    message: string,
    readonly cooldownMs: number,
  ) {
    super(message);
  }
}

class BadJsonError extends Error {}

function splitList(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function envModel(provider: TextProvider): string {
  const name = provider === "gemini" ? "AI_GEMINI_MODEL" : "AI_GROQ_MODEL";
  return (process.env[name] ?? "").trim();
}

export function loadKeys(provider: TextProvider, models: Record<string, string>): KeyEntry[] {
  const keyVar = provider === "gemini" ? "GEMINI_API_KEYS" : "GROQ_API_KEYS";
  const model = (models[provider] ?? "").trim() || envModel(provider);
  if (!model) return []; // No model name anywhere: this provider is skipped.
  return splitList(process.env[keyVar]).map((key, index) => ({
    provider,
    label: `${provider}-${index + 1}`,
    key,
    model,
  }));
}

export async function loadSettings(): Promise<Settings> {
  const fallback: Settings = { mode: "auto", textOrder: null, enabled: {}, models: {} };
  const { data, error } = await createSecretClient()
    .from("ai_settings")
    .select("mode, text_order, enabled, models")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("ai_settings load failed:", error.message);
    return fallback;
  }
  return {
    mode: (data.mode as string) ?? "auto",
    textOrder: (data.text_order as string[] | null) ?? null,
    enabled: (data.enabled as Record<string, boolean> | null) ?? {},
    models: (data.models as Record<string, string> | null) ?? {},
  };
}

function providerOrder(settings: Settings): TextProvider[] {
  const wanted =
    settings.mode !== "auto"
      ? [settings.mode]
      : (settings.textOrder ?? splitList(process.env.AI_TEXT_ORDER));
  const out: TextProvider[] = [];
  for (const name of wanted) {
    const provider = TEXT_PROVIDERS.find((p) => p === name);
    if (!provider || out.includes(provider)) continue;
    if (settings.enabled[provider] === false) continue;
    out.push(provider);
  }
  return out;
}

async function coolingDown(): Promise<Set<string>> {
  const { data, error } = await createSecretClient()
    .from("ai_key_state")
    .select("provider, key_label")
    .gt("cooldown_until", new Date().toISOString());
  if (error) {
    console.error("ai_key_state load failed:", error.message);
    return new Set();
  }
  return new Set((data ?? []).map((row) => `${row.provider}:${row.key_label}`));
}

export async function recordAttempt(
  kind: "text" | "image",
  provider: string,
  label: string,
  ok: boolean,
  error: string | null,
  cooldownMs: number,
) {
  const { error: rpcError } = await createSecretClient().rpc("ai_record_attempt", {
    p_kind: kind,
    p_provider: provider,
    p_label: label,
    p_ok: ok,
    p_error: error,
    p_cooldown_until:
      !ok && cooldownMs > 0 ? new Date(Date.now() + cooldownMs).toISOString() : null,
  });
  if (rpcError) console.error("ai_record_attempt failed:", rpcError.message);
}

function redact(text: string, key: string) {
  return key ? text.split(key).join("[key]") : text;
}

// How long a key rests after an error.
function classify(status: number, body: string): number {
  const minute = 60_000;
  if (status === 429) {
    // A daily quota will not recover soon. A per-minute limit will.
    return /per ?day|daily|\bRPD\b|\bTPD\b/i.test(body) ? 6 * 60 * minute : minute;
  }
  if (status >= 500) return 2 * minute;
  if (status === 401 || status === 403) return 60 * minute;
  return 10 * minute; // 400 / 404: usually a wrong model name or request.
}

async function post(url: string, headers: Record<string, string>, body: unknown, key: string) {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new ProviderError("Request timed out or the network failed.", 2 * 60_000);
  }
  if (!response.ok) {
    const raw = redact(await response.text().catch(() => ""), key).slice(0, 300);
    throw new ProviderError(`HTTP ${response.status}: ${raw}`, classify(response.status, raw));
  }
  return (await response.json()) as unknown;
}

async function callGemini(entry: KeyEntry, system: string, user: string): Promise<string> {
  const json = (await post(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(entry.model)}:generateContent`,
    { "x-goog-api-key": entry.key },
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
    },
    entry.key,
  )) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = json.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("");
  if (!text) throw new BadJsonError("Empty answer from Gemini.");
  return text;
}

async function callGroq(entry: KeyEntry, system: string, user: string): Promise<string> {
  const json = (await post(
    "https://api.groq.com/openai/v1/chat/completions",
    { Authorization: `Bearer ${entry.key}` },
    {
      model: entry.model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
      max_completion_tokens: 4000,
    },
    entry.key,
  )) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new BadJsonError("Empty answer from Groq.");
  return text;
}

function parseJson<T>(text: string, schema: z.ZodType<T>): T {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let value: unknown;
  try {
    value = JSON.parse(cleaned);
  } catch {
    throw new BadJsonError("The answer was not valid JSON.");
  }
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadJsonError(
      `The JSON did not match: ${result.error.issues[0]?.message ?? "invalid"}`,
    );
  }
  return result.data;
}

export async function generateJson<T>(options: {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  // Try only this provider (used by the Test button). Ignores mode and the enabled switch.
  only?: TextProvider;
  // Try keys even if they are resting (used by the Test button).
  ignoreCooldown?: boolean;
}): Promise<GenerateOk<T> | GenerateFail> {
  const settings = await loadSettings();
  const order = options.only ? [options.only] : providerOrder(settings);
  if (order.length === 0) {
    return { ok: false, error: "No text AI provider is enabled. Check the AI Models page." };
  }

  const resting = options.ignoreCooldown ? new Set<string>() : await coolingDown();
  let tried = 0;
  let lastError = "";

  for (const provider of order) {
    const keys = loadKeys(provider, settings.models);
    for (const entry of keys) {
      if (resting.has(`${entry.provider}:${entry.label}`)) continue;
      tried += 1;

      try {
        // Invalid JSON: one retry on the same key, then move on.
        let data: T | undefined;
        let badJson: BadJsonError | null = null;
        for (let attempt = 0; attempt < 2 && data === undefined; attempt += 1) {
          const text =
            provider === "gemini"
              ? await callGemini(entry, options.system, options.user)
              : await callGroq(entry, options.system, options.user);
          try {
            data = parseJson(text, options.schema);
          } catch (error) {
            if (!(error instanceof BadJsonError)) throw error;
            badJson = error;
          }
        }
        if (data === undefined) throw badJson ?? new BadJsonError("Invalid answer.");

        await recordAttempt("text", entry.provider, entry.label, true, null, 0);
        return { ok: true, data, provider: entry.provider, keyLabel: entry.label };
      } catch (error) {
        const message =
          error instanceof Error ? redact(error.message, entry.key) : "Unknown error.";
        const cooldown = error instanceof ProviderError ? error.cooldownMs : 0;
        lastError = `${entry.label}: ${message}`;
        await recordAttempt("text", entry.provider, entry.label, false, message, cooldown);
      }
    }
  }

  if (tried === 0) {
    return {
      ok: false,
      error:
        "No key is available. Keys are resting after errors, or the keys or the model name are missing.",
    };
  }
  return { ok: false, error: `All providers failed. Last error: ${lastError}` };
}

// Model ids the provider offers for text. Uses the first key of that provider.
export async function fetchModelList(
  provider: TextProvider,
): Promise<{ ok: true; models: string[] } | { ok: false; error: string }> {
  const keyVar = provider === "gemini" ? "GEMINI_API_KEYS" : "GROQ_API_KEYS";
  const key = splitList(process.env[keyVar])[0];
  if (!key) return { ok: false, error: `No key in ${keyVar}.` };

  try {
    if (provider === "gemini") {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
        {
          headers: { "x-goog-api-key": key },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          cache: "no-store",
        },
      );
      if (!response.ok) return { ok: false, error: `HTTP ${response.status}` };
      const json = (await response.json()) as {
        models?: { name?: string; supportedGenerationMethods?: string[] }[];
      };
      const skip =
        /tts|image|lyria|transcribe|robotics|computer-use|deep-research|embedding|antigravity|omni|aqa/i;
      const models = (json.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
        .map((m) => (m.name ?? "").replace(/^models\//, ""))
        .filter((name) => name && !skip.test(name));
      return { ok: true, models: models.sort() };
    }

    const response = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: `HTTP ${response.status}` };
    const json = (await response.json()) as { data?: { id?: string }[] };
    const skip = /whisper|orpheus|guard|safeguard|tts/i;
    const models = (json.data ?? []).map((m) => m.id ?? "").filter((id) => id && !skip.test(id));
    return { ok: true, models: models.sort() };
  } catch {
    return { ok: false, error: "The request timed out or the network failed." };
  }
}

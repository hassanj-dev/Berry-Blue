import type { Metadata } from "next";
import { AiModelsForm, type StateRow, type UsageRow } from "@/components/AiModelsForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";

export const metadata: Metadata = { title: "AI models" };
export const dynamic = "force-dynamic";

function countKeys(name: string) {
  return (process.env[name] ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean).length;
}

export default async function AiModelsPage() {
  await requireAdmin();
  const supabase = createSecretClient();

  const { data: settings, error } = await supabase
    .from("ai_settings")
    .select("mode, enabled, models, image_daily_cap")
    .eq("id", 1)
    .maybeSingle();
  if (error) {
    throw new Error(`ai_settings failed: ${error.message}. Did you run the P6 SQL?`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const { data: usageRows } = await supabase
    .from("ai_usage")
    .select("provider, key_label, requests, failures")
    .eq("day", today)
    .eq("kind", "text")
    .order("key_label");
  const { data: stateRows } = await supabase
    .from("ai_key_state")
    .select("provider, key_label, cooldown_until, last_error")
    .order("key_label");

  const enabled = (settings?.enabled as Record<string, boolean> | null) ?? {};
  const models = (settings?.models as Record<string, string> | null) ?? {};
  const mode = settings?.mode === "gemini" || settings?.mode === "groq" ? settings.mode : "auto";

  const usage: UsageRow[] = (usageRows ?? []).map((row) => ({
    provider: row.provider as string,
    keyLabel: row.key_label as string,
    requests: row.requests as number,
    failures: row.failures as number,
  }));
  const states: StateRow[] = (stateRows ?? []).map((row) => ({
    provider: row.provider as string,
    keyLabel: row.key_label as string,
    cooldownUntil: (row.cooldown_until as string | null) ?? null,
    lastError: (row.last_error as string | null) ?? null,
  }));

  return (
    <div>
      <PageHeader
        title="AI models"
        description="Choose the provider and the model for the SEO text helper. Changes apply to the next request."
      />
      <AiModelsForm
        initial={{
          mode,
          enabled: { gemini: enabled.gemini !== false, groq: enabled.groq !== false },
          models: { gemini: models.gemini ?? "", groq: models.groq ?? "" },
          imageDailyCap: (settings?.image_daily_cap as number | null) ?? 20,
        }}
        envModels={{
          gemini: (process.env.AI_GEMINI_MODEL ?? "").trim(),
          groq: (process.env.AI_GROQ_MODEL ?? "").trim(),
        }}
        keyCounts={{ gemini: countKeys("GEMINI_API_KEYS"), groq: countKeys("GROQ_API_KEYS") }}
        usage={usage}
        states={states}
      />
    </div>
  );
}

import "server-only";
import sharp from "sharp";
import { z } from "zod";
import { recordAttempt } from "@/lib/ai-text/router";
import { createSecretClient } from "@/lib/supabase/secret";

// AI picture (square by default, or any size such as 800 x 1000) with Cloudflare Workers AI,
// FLUX.2 [klein] (an image editing model, it takes no mask).
//
// 1. The thumbnail is placed on a reference canvas that has the SAME SHAPE as the output
//    (max 480 x 480, the model wants inputs under 512 x 512). The thumbnail sits in the middle,
//    and the space around it is filled with a blurred copy of the same thumbnail.
//    So the model only has to "continue the scene into the blurry area", which is a much easier
//    job than repainting a whole picture in a new shape (that is what changed the characters before).
// 2. A short, positive prompt tells the model: keep the characters and style, repaint the blurry
//    area as sharp scenery, and (if wanted) remove all text.
// 3. The AI picture is resized to the output size. No sharpening and no colour boost, because both made
//    the AI artifacts easier to see.
//    - keepText false: the AI picture IS the final image. The original thumbnail is NOT pasted on top,
//      so the text from the thumbnail cannot come back.
//    - keepText true: the ORIGINAL thumbnail is pasted back in the middle with soft edges, so the title,
//      the characters and the art stay exactly as they were. The AI only paints the new area around it.
//      (A diffusion model cannot be trusted to redraw letters or faces: it changes them.)
//      If the thumbnail already has the right shape, the AI is skipped and the picture is only resized.
//
// Call outpaintSquare(buffer) for 800 x 800 without text.
// Options: { width, height, keepText } (keepText true keeps the title text).
// If the AI fails, nothing is made: the caller shows the error.
// Keys: CLOUDFLARE_ACCOUNTS=[{"accountId":"32 hex","token":"..."}] (many accounts allowed).
// Model: AI_CLOUDFLARE_IMAGE_MODEL (from .env.local), for example @cf/black-forest-labs/flux-2-klein-4b

const CANVAS = 480; // longest side of the reference image sent to the model (must stay under 512)
const OUT = 800; // default output size (square)
const GENERATE = 1280; // largest side asked from the model (each side is a multiple of 16, 256 to 1920). Lower it to save free neurons.
const OVERSAMPLE = 1.25; // ask the model for a picture a little bigger than the output, then scale down for a sharper result
const REMOVE_TEXT = true; // true: always use the AI so the text is removed, even if the shape already fits
const SAME_SHAPE = 0.04; // aspect ratios closer than this count as the same shape
const BLUR = 24; // blur of the filler around the thumbnail on the reference canvas
const PASTE_BACK = true; // keepText true: paste the original thumbnail back on top of the AI picture
const FEATHER = 0.05; // soft edge of the pasted original, as a part of the shorter output side
const TIMEOUT_MS = 90_000;
const PROVIDER = "cloudflare";

function shapeWord(width: number, height: number) {
  if (Math.abs(width / height - 1) < 0.02) return "square";
  return height > width ? "portrait" : "landscape";
}

// Prompt rules for FLUX.2 klein (a small distilled model):
// - natural sentences, most important things first
// - say what to do, not what to avoid (it does not follow negative prompts well)
// - short: every extra rule makes it drift away from the reference
function buildPrompt(width: number, height: number, keepText: boolean) {
  const textRule = keepText
    ? "The picture in the middle, with its title and logo, stays exactly as it is. " +
      "Do not add any new text, letters or logos in the repainted area."
    : "The final image contains artwork only. " +
      "Any text, title, logo, watermark, button, interface element, border or frame in the reference is repainted as clean scenery " +
      "that matches its surroundings, so no lettering remains anywhere.";

  return [
    `Turn this reference into one seamless, high quality ${shapeWord(width, height)} illustration for a game store card.`,
    "The sharp area in the middle is the original artwork. The soft, blurred area around it is only a placeholder: " +
      "repaint it as a sharp, detailed continuation of the same scene, with the same place, perspective, lighting, materials and colour palette. " +
      "If the scene is indoors, continue the walls, floor and furniture. If it is outdoors, continue the landscape and sky. " +
      "If the background is plain or a gradient, continue that same background.",
    "Keep the characters exactly as they are: the same faces, pose, outfit, proportions and art style. " +
      "Add no new characters, objects or story elements.",
    "Keep the main subject large and centred, with a small safe margin to the edges because the corners are rounded.",
    textRule,
    "Natural, faithful colours with soft contrast. Crisp edges, fine texture and depth, like a polished production render.",
  ].join(" ");
}

const accountsSchema = z
  .array(
    z.object({
      accountId: z.string().regex(/^[0-9a-fA-F]{32}$/),
      token: z.string().min(10),
    }),
  )
  .max(5);

type Account = { label: string; accountId: string; token: string };

// ai = true: the image was made by the AI. ai = false: the image was already almost the right shape and
// text removal is turned off, so it was only resized (no AI was needed).
export type OutpaintResult = { buffer: Buffer; label: string; ai: boolean } | { skipped: string };

class CloudflareError extends Error {
  constructor(
    message: string,
    readonly cooldownMs: number,
  ) {
    super(message);
  }
}

function loadAccounts(): Account[] {
  const raw = (process.env.CLOUDFLARE_ACCOUNTS ?? "").trim();
  if (!raw) return [];
  try {
    const parsed = accountsSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return [];
    return parsed.data.map((account, index) => ({
      label: `cloudflare-${index + 1}`,
      accountId: account.accountId,
      token: account.token,
    }));
  } catch {
    return [];
  }
}

async function restingLabels(): Promise<Set<string>> {
  const { data, error } = await createSecretClient()
    .from("ai_key_state")
    .select("key_label")
    .eq("provider", PROVIDER)
    .gt("cooldown_until", new Date().toISOString());
  if (error) {
    console.error("ai_key_state load failed:", error.message);
    return new Set();
  }
  return new Set((data ?? []).map((row) => row.key_label as string));
}

function msUntilUtcMidnight() {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 1);
  return next - now.getTime();
}

function classify(status: number, body: string): number {
  const minute = 60_000;
  // 3030 = the output safety check rejected one picture. It is about this picture, not the account.
  if (/\b3030\b/.test(body)) return 0;
  if (status === 429) {
    // Daily free neurons used up: rest until the reset at 00:00 UTC.
    return /3036|daily free allocation|10,?000 neurons/i.test(body)
      ? msUntilUtcMidnight()
      : 2 * minute;
  }
  if (status >= 500) return 2 * minute;
  if (status === 401 || status === 403 || status === 410) return 60 * minute;
  return 10 * minute;
}

function redact(text: string, account: Account) {
  return text.split(account.token).join("[token]").split(account.accountId).join("[account]");
}

// Size asked from the model: same shape as the output, a little bigger than the output (OVERSAMPLE,
// at most GENERATE), so the picture is sharp after it is scaled down. Each side is a multiple of 16.
function modelSize(width: number, height: number) {
  const longest = Math.min(GENERATE, Math.round(Math.max(width, height) * OVERSAMPLE));
  const factor = longest / Math.max(width, height);
  const snap = (value: number) =>
    Math.min(1920, Math.max(256, Math.round((value * factor) / 16) * 16));
  return { width: snap(width), height: snap(height) };
}

type Upright = { buffer: Buffer; width: number; height: number };

// The thumbnail with its EXIF rotation applied, as PNG, with the real width and height.
async function loadUpright(source: Buffer): Promise<Upright> {
  const { data, info } = await sharp(source, { failOn: "none" })
    .rotate()
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height };
}

// Reference canvas: same shape as the output (fits inside CANVAS x CANVAS).
// - Thumbnail already has that shape: it is used as it is.
// - Otherwise: the thumbnail is centred, complete and unchanged, on a blurred copy of itself that fills the canvas.
async function buildReference(upright: Upright, outW: number, outH: number): Promise<Buffer> {
  const targetRatio = outW / outH;
  const canvasW = targetRatio >= 1 ? CANVAS : Math.max(64, Math.round(CANVAS * targetRatio));
  const canvasH = targetRatio >= 1 ? Math.max(64, Math.round(CANVAS / targetRatio)) : CANVAS;

  if (Math.abs(upright.width / upright.height - targetRatio) < SAME_SHAPE) {
    return sharp(upright.buffer).resize(canvasW, canvasH, { fit: "cover" }).png().toBuffer();
  }

  const background = await sharp(upright.buffer)
    .resize(canvasW, canvasH, { fit: "cover" })
    .blur(BLUR)
    .png()
    .toBuffer();
  const foreground = await sharp(upright.buffer)
    .resize(canvasW, canvasH, { fit: "inside" })
    .png()
    .toBuffer();

  return sharp(background)
    .composite([{ input: foreground, gravity: "centre" }])
    .png()
    .toBuffer();
}

type Patch = { buffer: Buffer; left: number; top: number };

// The original thumbnail, ready to be pasted on top of the AI picture. It gets the same place and size it has
// on the reference canvas (centred, complete), and soft edges on the sides that do not touch the border of the
// output, so the join with the AI area is not visible.
async function buildPatch(upright: Upright, outW: number, outH: number): Promise<Patch> {
  const scale = Math.min(outW / upright.width, outH / upright.height);
  let width = Math.round(upright.width * scale);
  let height = Math.round(upright.height * scale);
  if (Math.abs(width - outW) <= 2) width = outW;
  if (Math.abs(height - outH) <= 2) height = outH;
  const left = Math.round((outW - width) / 2);
  const top = Math.round((outH - height) / 2);

  const { data } = await sharp(upright.buffer)
    .resize(width, height, { fit: "fill", kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const feather = Math.max(
    1,
    Math.min(Math.round(Math.min(outW, outH) * FEATHER), Math.floor(Math.min(width, height) / 4)),
  );
  const softLeft = left > 0;
  const softRight = left + width < outW;
  const softTop = top > 0;
  const softBottom = top + height < outH;
  const ramp = (distance: number, soft: boolean) => {
    if (!soft || distance >= feather) return 1;
    const t = (distance + 0.5) / feather;
    return t * t * (3 - 2 * t);
  };

  for (let y = 0; y < height; y++) {
    const rowAlpha = Math.min(ramp(y, softTop), ramp(height - 1 - y, softBottom));
    for (let x = 0; x < width; x++) {
      const alpha = Math.min(rowAlpha, ramp(x, softLeft), ramp(width - 1 - x, softRight));
      data[(y * width + x) * 4 + 3] = Math.round(alpha * 255);
    }
  }

  const buffer = await sharp(data, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
  return { buffer, left, top };
}

async function runModel(
  account: Account,
  model: string,
  image: Buffer,
  width: number,
  height: number,
  keepText: boolean,
) {
  const size = modelSize(width, height);

  // FLUX.2 takes multipart form data. The reference image must be named input_image_0.
  const form = new FormData();
  form.append("prompt", buildPrompt(width, height, keepText));
  form.append("width", String(size.width));
  form.append("height", String(size.height));
  form.append(
    "input_image_0",
    new Blob([new Uint8Array(image)], { type: "image/png" }),
    "input.png",
  );

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${account.accountId}/ai/run/${model}`,
      {
        method: "POST",
        // No Content-Type here: fetch adds it with the multipart boundary.
        headers: { Authorization: `Bearer ${account.token}` },
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      },
    );
  } catch {
    throw new CloudflareError("Request timed out or the network failed.", 2 * 60_000);
  }

  if (!response.ok) {
    const raw = redact(await response.text().catch(() => ""), account).slice(0, 300);
    throw new CloudflareError(`HTTP ${response.status}: ${raw}`, classify(response.status, raw));
  }

  // The answer is JSON with a base64 image. A raw image is accepted too.
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const json = (await response.json()) as { result?: { image?: string }; image?: string };
    const b64 = json.result?.image ?? json.image;
    if (!b64) throw new CloudflareError("The answer had no image.", 10 * 60_000);
    return Buffer.from(b64, "base64");
  }
  return Buffer.from(await response.arrayBuffer());
}

// Never throws. Returns the image, or the reason why no image could be made.
export async function outpaintSquare(
  source: Buffer,
  size: { width?: number; height?: number; keepText?: boolean } = {},
): Promise<OutpaintResult> {
  const outW = size.width ?? OUT;
  const outH = size.height ?? OUT;
  const keepText = size.keepText ?? false;
  const model = (process.env.AI_CLOUDFLARE_IMAGE_MODEL ?? "").trim();
  if (!model) return { skipped: "AI_CLOUDFLARE_IMAGE_MODEL is not set." };

  const accounts = loadAccounts();
  if (accounts.length === 0) return { skipped: "CLOUDFLARE_ACCOUNTS is missing or not valid." };

  let reference: Buffer;
  let patch: Patch | null = null;
  try {
    const upright = await loadUpright(source);

    // Already almost the right shape AND the AI has nothing to remove: only resize.
    // With keepText the AI could only damage the picture, so it is skipped.
    const sameShape = Math.abs(upright.width / upright.height - outW / outH) < SAME_SHAPE;
    if (sameShape && (keepText || !REMOVE_TEXT)) {
      const buffer = await sharp(upright.buffer)
        .resize(outW, outH, { fit: "cover", kernel: "lanczos3" })
        .webp({ quality: 90 })
        .toBuffer();
      return { buffer, label: "resize", ai: false };
    }

    reference = await buildReference(upright, outW, outH);
    if (keepText && PASTE_BACK) patch = await buildPatch(upright, outW, outH);
  } catch {
    return { skipped: "The thumbnail could not be read as an image." };
  }

  const resting = await restingLabels();
  const errors: string[] = [];

  for (const account of accounts) {
    if (resting.has(account.label)) continue;
    try {
      const generated = await runModel(account, model, reference, outW, outH, keepText);

      // keepText false: the AI picture IS the final image (nothing pasted on top, so no text comes back).
      // keepText true: the original thumbnail is pasted back in the middle, so the title and the characters are exact.
      // Only a clean high quality downscale: no sharpen and no colour boost, they made the artifacts worse.
      const pipeline = sharp(generated).resize(outW, outH, { fit: "cover", kernel: "lanczos3" });
      if (patch) pipeline.composite([{ input: patch.buffer, left: patch.left, top: patch.top }]);
      const buffer = await pipeline.webp({ quality: 90 }).toBuffer();

      await recordAttempt("image", PROVIDER, account.label, true, null, 0);
      return { buffer, label: account.label, ai: true };
    } catch (error) {
      const message = error instanceof Error ? redact(error.message, account) : "Unknown error.";
      const cooldown = error instanceof CloudflareError ? error.cooldownMs : 10 * 60_000;
      await recordAttempt("image", PROVIDER, account.label, false, message, cooldown);
      errors.push(`${account.label}: ${message}`);
    }
  }

  return {
    skipped:
      errors.length > 0 ? errors.join(" | ").slice(0, 300) : "All Cloudflare accounts are resting.",
  };
}

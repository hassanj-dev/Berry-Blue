import "server-only";
import sharp from "sharp";

const SIZE = 800;
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

// Square mobile image from a wide thumbnail: the original sits in the middle (scaled to fit),
// a blurred, zoomed copy of it fills the rest. No AI, no cost, always works.
export async function blurFitSquare(input: Buffer): Promise<Buffer> {
  const base = sharp(input, { failOn: "none" }).rotate();

  const background = await base
    .clone()
    .resize(SIZE, SIZE, { fit: "cover" })
    .blur(28)
    .modulate({ brightness: 0.85 })
    .toBuffer();

  const foreground = await base.clone().resize(SIZE, SIZE, { fit: "inside" }).toBuffer();

  return sharp(background)
    .composite([{ input: foreground, gravity: "centre" }])
    .webp({ quality: 82 })
    .toBuffer();
}

// Downloads the saved thumbnail (https only, 20 s, 10 MB max).
export async function downloadImage(url: string): Promise<Buffer> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("The thumbnail link is not valid.");
  }
  if (parsed.protocol !== "https:") throw new Error("The thumbnail link is not https.");

  const response = await fetch(parsed, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!response.ok) throw new Error(`The thumbnail download failed (HTTP ${response.status}).`);

  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_SOURCE_BYTES) throw new Error("The thumbnail is larger than 10 MB.");

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_SOURCE_BYTES) throw new Error("The thumbnail is larger than 10 MB.");
  return buffer;
}

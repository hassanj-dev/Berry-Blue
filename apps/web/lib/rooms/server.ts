import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { createSecretClient } from "@/lib/supabase/secret";
import { isRoomGame, isRoomState, type RoomGame, type RoomState, type Seat } from "./logic";

// No 0, O, 1, I or L: easier to read out loud and to type from a message.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 5;

export const CODE_PATTERN = /^[A-Z0-9]{4,8}$/;

export function normalizeCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

export function makeCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i += 1) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

export function makeToken(): string {
  return randomBytes(18).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export type RoomRow = { code: string; game: RoomGame; state: RoomState; version: number };

export async function loadRoom(code: string): Promise<RoomRow | null> {
  const { data, error } = await createSecretClient()
    .from("rooms")
    .select("code, game, state, version")
    .eq("code", code)
    .maybeSingle();

  if (error) throw new Error(`loadRoom failed: ${error.message}`);
  if (!data || !isRoomGame(data.game) || !isRoomState(data.state)) return null;
  return { code: data.code, game: data.game, state: data.state, version: Number(data.version) };
}

// Which seat does this token belong to? null = nobody.
export async function seatForToken(code: string, token: unknown): Promise<Seat | null> {
  if (typeof token !== "string" || token.length < 10 || token.length > 100) return null;

  const { data, error } = await createSecretClient()
    .from("room_players")
    .select("seat, token_hash")
    .eq("room_code", code);
  if (error) throw new Error(`seatForToken failed: ${error.message}`);

  const hash = hashToken(token);
  for (const row of data ?? []) {
    if (sameHash(String(row.token_hash), hash)) return row.seat === 1 ? 1 : 0;
  }
  return null;
}

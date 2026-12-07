import { NextResponse } from "next/server";
import { allow } from "@/lib/rate-limit";
import { hashToken, loadRoom, makeToken, normalizeCode, seatForToken } from "@/lib/rooms/server";
import { createSecretClient } from "@/lib/supabase/secret";

const HEADERS = { "Cache-Control": "no-store" };

// Open a room link. Three answers:
//  - the browser already has a token for this room: it gets its seat back (refresh, or a lost connection)
//  - seat 1 is free: this visitor becomes player 2 and the game starts
//  - both seats are taken: seat is null, the visitor can only watch
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = normalizeCode((await params).code);
  if (!code) return NextResponse.json({ error: "Not found." }, { status: 404, headers: HEADERS });

  if (!(await allow("room-join", 60, 600))) {
    return NextResponse.json({ error: "Too many tries." }, { status: 429, headers: HEADERS });
  }

  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;

  try {
    const room = await loadRoom(code);
    if (!room) return NextResponse.json({ error: "Not found." }, { status: 404, headers: HEADERS });

    const known = await seatForToken(code, body?.token);
    if (known !== null) {
      return NextResponse.json({ seat: known, token: body?.token }, { headers: HEADERS });
    }

    if (room.state.joined[1]) {
      return NextResponse.json({ seat: null }, { headers: HEADERS });
    }

    const supabase = createSecretClient();
    const token = makeToken();

    // The primary key (room_code, seat) lets only one visitor win this seat, even if two open the link together.
    const insert = await supabase
      .from("room_players")
      .insert({ room_code: code, seat: 1, token_hash: hashToken(token) });
    if (insert.error) {
      if (insert.error.code === "23505") {
        return NextResponse.json({ seat: null }, { headers: HEADERS });
      }
      throw new Error(insert.error.message);
    }

    const state = { ...room.state, joined: [true, true], status: "playing" as const };
    const update = await supabase
      .from("rooms")
      .update({ state, version: room.version + 1, updated_at: new Date().toISOString() })
      .eq("code", code);
    if (update.error) throw new Error(update.error.message);

    return NextResponse.json({ seat: 1, token }, { headers: HEADERS });
  } catch (error) {
    console.error("room join failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Try again." }, { status: 503, headers: HEADERS });
  }
}

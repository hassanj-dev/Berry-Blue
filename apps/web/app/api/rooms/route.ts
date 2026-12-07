import { NextResponse } from "next/server";
import { allow } from "@/lib/rate-limit";
import { isRoomGame, newRoomState } from "@/lib/rooms/logic";
import { hashToken, makeCode, makeToken } from "@/lib/rooms/server";
import { createSecretClient } from "@/lib/supabase/secret";

const HEADERS = { "Cache-Control": "no-store" };

// Create a room. Answers { code, token, seat: 0 }. The token is the player's key: it stays in the browser.
export async function POST(request: Request) {
  if (!(await allow("room-create", 20, 3600))) {
    return NextResponse.json(
      { error: "Too many rooms. Try again later." },
      { status: 429, headers: HEADERS },
    );
  }

  const body = (await request.json().catch(() => null)) as { game?: unknown } | null;
  if (!isRoomGame(body?.game)) {
    return NextResponse.json({ error: "Unknown game." }, { status: 400, headers: HEADERS });
  }
  const game = body.game;
  const supabase = createSecretClient();

  // Old rooms are removed here, so no separate scheduled job is needed.
  const cleanup = await supabase.rpc("cleanup_rooms");
  if (cleanup.error) console.error("cleanup_rooms failed:", cleanup.error.message);

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = makeCode();
    const { error } = await supabase
      .from("rooms")
      .insert({ code, game, state: newRoomState(game), version: 0 });

    if (error) {
      // 23505 = this code already exists: try another one.
      if (error.code === "23505") continue;
      console.error("create room failed:", error.message);
      return NextResponse.json(
        { error: "Could not create the room." },
        { status: 500, headers: HEADERS },
      );
    }

    const token = makeToken();
    const player = await supabase
      .from("room_players")
      .insert({ room_code: code, seat: 0, token_hash: hashToken(token) });
    if (player.error) {
      console.error("create room player failed:", player.error.message);
      await supabase.from("rooms").delete().eq("code", code);
      return NextResponse.json(
        { error: "Could not create the room." },
        { status: 500, headers: HEADERS },
      );
    }

    return NextResponse.json({ code, token, seat: 0 }, { headers: HEADERS });
  }

  return NextResponse.json(
    { error: "Could not create the room." },
    { status: 500, headers: HEADERS },
  );
}

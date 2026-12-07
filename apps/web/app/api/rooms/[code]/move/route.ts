import { NextResponse } from "next/server";
import { allow } from "@/lib/rate-limit";
import { applyMove, rematch } from "@/lib/rooms/logic";
import { loadRoom, normalizeCode, seatForToken } from "@/lib/rooms/server";
import { createSecretClient } from "@/lib/supabase/secret";

const HEADERS = { "Cache-Control": "no-store" };

// A move, or a rematch. The server checks everything: whose turn it is, if the move is legal, who won.
// The browser only sends its token and the cell or column it picked.
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = normalizeCode((await params).code);
  if (!code) return NextResponse.json({ error: "Not found." }, { status: 404, headers: HEADERS });

  if (!(await allow("room-move", 120, 60))) {
    return NextResponse.json({ error: "Slow down a little." }, { status: 429, headers: HEADERS });
  }

  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
    move?: unknown;
    action?: unknown;
  } | null;

  try {
    const seat = await seatForToken(code, body?.token);
    if (seat === null) {
      return NextResponse.json(
        { error: "You are not a player in this room." },
        { status: 403, headers: HEADERS },
      );
    }

    const room = await loadRoom(code);
    if (!room) return NextResponse.json({ error: "Not found." }, { status: 404, headers: HEADERS });

    const result =
      body?.action === "rematch"
        ? rematch(room.game, room.state)
        : applyMove(room.game, room.state, seat, body?.move);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400, headers: HEADERS });
    }

    // "version" must still be the one we read: if the other player moved in the meantime, this fails
    // with 409 and the page reloads the board instead of overwriting their move.
    const { data, error } = await createSecretClient()
      .from("rooms")
      .update({
        state: result.state,
        version: room.version + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("code", code)
      .eq("version", room.version)
      .select("code");

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: "The board changed. Try again." },
        { status: 409, headers: HEADERS },
      );
    }

    return NextResponse.json(
      { room: { code, game: room.game, state: result.state, version: room.version + 1 } },
      { headers: HEADERS },
    );
  } catch (error) {
    console.error("room move failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Try again." }, { status: 503, headers: HEADERS });
  }
}

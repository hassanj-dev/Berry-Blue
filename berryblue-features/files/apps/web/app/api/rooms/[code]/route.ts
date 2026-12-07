import { connection, NextResponse } from "next/server";
import { loadRoom, normalizeCode } from "@/lib/rooms/server";

const HEADERS = { "Cache-Control": "no-store" };

// The board of a room. Public by design (it holds no secrets). The page uses it to load and as a backup
// when the live connection is slow.
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  await connection();
  const code = normalizeCode((await params).code);
  if (!code) return NextResponse.json({ error: "Not found." }, { status: 404, headers: HEADERS });

  try {
    const room = await loadRoom(code);
    if (!room) return NextResponse.json({ error: "Not found." }, { status: 404, headers: HEADERS });
    return NextResponse.json({ room }, { headers: HEADERS });
  } catch (error) {
    console.error("room read failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Try again." }, { status: 503, headers: HEADERS });
  }
}

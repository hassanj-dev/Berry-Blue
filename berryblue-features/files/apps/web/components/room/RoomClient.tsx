"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { createPublicClient } from "@/lib/supabase/public";
import {
  GAMES,
  isRoomGame,
  isRoomState,
  type RoomGame,
  type RoomState,
  type Seat,
} from "@/lib/rooms/logic";
import { RoomBoard } from "./RoomBoard";
import { readToken, saveToken } from "./room-storage";

type Room = { code: string; game: RoomGame; state: RoomState; version: number };
type Phase = "loading" | "ready" | "missing" | "error";

const POLL_MS = 3000;

type JoinResult =
  { status: "ok"; seat: Seat | null; token?: string } | { status: "missing" } | { status: "error" };

// One join request per room at a time. In development React runs effects twice; without this the second
// request would find the seat already taken and the player would end up as a spectator.
const joins = new Map<string, Promise<JoinResult>>();

function joinRoom(code: string): Promise<JoinResult> {
  const existing = joins.get(code);
  if (existing) return existing;

  const request = (async (): Promise<JoinResult> => {
    try {
      const response = await fetch(`/api/rooms/${code}/join`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: readToken(code) }),
      });
      if (response.status === 404) return { status: "missing" };
      if (!response.ok) return { status: "error" };
      const data = (await response.json()) as { seat: Seat | null; token?: string };
      if (data.token) saveToken(code, data.token);
      return { status: "ok", seat: data.seat, token: data.token };
    } catch {
      return { status: "error" };
    }
  })();

  joins.set(code, request);
  void request.finally(() => window.setTimeout(() => joins.delete(code), 2000));
  return request;
}

function parseRoom(value: unknown): Room | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  if (typeof r.code !== "string" || !isRoomGame(r.game) || !isRoomState(r.state)) return null;
  return { code: r.code, game: r.game, state: r.state, version: Number(r.version) || 0 };
}

export function RoomClient({ code }: { code: string }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [seat, setSeat] = useState<Seat | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const tokenRef = useRef<string | null>(null);
  const versionRef = useRef(-1);

  // Only a newer board replaces the one on screen, so a slow answer never shows an old position.
  const accept = useCallback((next: Room | null) => {
    if (!next || next.version < versionRef.current) return;
    versionRef.current = next.version;
    setRoom(next);
  }, []);

  const reload = useCallback(async () => {
    try {
      const response = await fetch(`/api/rooms/${code}`, { cache: "no-store" });
      if (response.status === 404) {
        setPhase("missing");
        return;
      }
      if (!response.ok) return;
      const data = (await response.json()) as { room?: unknown };
      accept(parseRoom(data.room));
    } catch {
      // offline for a moment: the next poll tries again
    }
  }, [code, accept]);

  // 1. Take a seat (or get the old one back), then show the board.
  useEffect(() => {
    let cancelled = false;

    joinRoom(code).then(async (result) => {
      if (cancelled) return;
      if (result.status !== "ok") {
        setPhase(result.status);
        return;
      }
      if (result.token) tokenRef.current = result.token;
      setSeat(result.seat);
      await reload();
      if (!cancelled) setPhase((current) => (current === "loading" ? "ready" : current));
    });

    return () => {
      cancelled = true;
    };
  }, [code, reload]);

  // 2. Live updates. The poll below covers a missed message or a phone that was asleep.
  useEffect(() => {
    if (phase !== "ready") return;

    const supabase = createPublicClient();
    const channel = supabase
      .channel(`room-${code}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `code=eq.${code}` },
        (payload) => accept(parseRoom(payload.new)),
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "rooms", filter: `code=eq.${code}` },
        () => setPhase("missing"),
      )
      .subscribe();

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void reload();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [phase, code, accept, reload]);

  async function send(body: { move?: number; action?: "rematch" }) {
    const token = tokenRef.current ?? readToken(code);
    if (!token) return;
    setMessage("");
    try {
      const response = await fetch(`/api/rooms/${code}/move`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, ...body }),
      });
      const data = (await response.json().catch(() => null)) as {
        room?: unknown;
        error?: string;
      } | null;
      if (response.ok) {
        accept(parseRoom(data?.room));
        return;
      }
      if (response.status === 409) await reload();
      else setMessage(data?.error ?? "Something went wrong. Try again.");
    } catch {
      setMessage("No connection. Try again.");
    }
  }

  if (phase === "loading") {
    return <p className="text-sm text-muted">Opening the room...</p>;
  }

  if (phase === "missing") {
    return (
      <div className="flex max-w-md flex-col gap-3">
        <h1 className="text-2xl font-bold">This room is gone</h1>
        <p className="text-sm text-muted">
          The code may be wrong, or the room expired. Rooms close after a few hours without moves.
        </p>
        <div>
          <Link
            href="/room"
            className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            Start a new room
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "error" || !room) {
    return (
      <div className="flex max-w-md flex-col gap-3">
        <p role="alert" className="text-sm text-danger">
          Could not open the room. Check your connection and try again.
        </p>
        <div>
          <Button type="button" onClick={() => window.location.reload()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const { state, game } = room;
  const gameName = GAMES.find((g) => g.id === game)?.name ?? "Game";
  const playing = state.status === "playing";
  const myTurn = playing && seat !== null && state.turn === seat;
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/room/${code}`;

  let status: string;
  if (state.status === "waiting") status = "Waiting for your friend to open the link...";
  else if (seat === null)
    status = playing ? `Watching: player ${state.turn + 1}'s turn` : "Round over";
  else if (state.status === "finished") {
    status =
      state.winner === "draw"
        ? "It is a draw."
        : state.winner === seat
          ? "You won!"
          : "Your friend won.";
  } else status = myTurn ? "Your turn" : "Your friend's turn";

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(
    `Play ${gameName} with me on BerryBlue! Tap the link, no signup needed: ${link}`,
  )}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage("Could not copy. Press and hold the link to copy it.");
    }
  }

  async function share() {
    try {
      await navigator.share({ title: "BerryBlue", text: `Play ${gameName} with me!`, url: link });
    } catch {
      // closed by the player: nothing to do
    }
  }

  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{gameName}</h1>
          <p className="mt-1 text-sm text-muted">
            Room <span className="font-mono tracking-widest text-foreground">{code}</span>
          </p>
        </div>
        {seat !== null ? (
          <p className="text-right text-sm text-muted" aria-label="Score">
            {game === "tictactoe" ? "X" : "Red"} {state.scores[0]} : {state.scores[1]}{" "}
            {game === "tictactoe" ? "O" : "Yellow"}
            {seat !== null ? (
              <span className="block text-xs">
                You are{" "}
                {game === "tictactoe" ? (seat === 0 ? "X" : "O") : seat === 0 ? "Red" : "Yellow"}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>

      <p
        role="status"
        className={
          "rounded-xl border px-4 py-3 text-sm font-medium " +
          (myTurn ? "border-brand bg-brand/10 text-foreground" : "border-border bg-foreground/5")
        }
      >
        {status}
      </p>

      {state.status === "waiting" ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-border p-4">
          <p className="text-sm">
            Send this link to a friend. They open it and you are both in. No signup.
          </p>
          <p className="break-all rounded-lg bg-foreground/5 px-3 py-2 font-mono text-xs">{link}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-lg bg-green-600 px-5 text-sm font-medium text-white hover:bg-green-700"
            >
              Send on WhatsApp
            </a>
            <Button type="button" variant="secondary" onClick={copy}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            {canShare ? (
              <Button type="button" variant="secondary" onClick={share}>
                Share...
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <RoomBoard
        game={game}
        state={state}
        mySeat={seat}
        canMove={myTurn}
        onMove={(move) => void send({ move })}
      />

      {state.status === "finished" && seat !== null ? (
        <div className="flex justify-center">
          <Button type="button" onClick={() => void send({ action: "rematch" })}>
            Play again
          </Button>
        </div>
      ) : null}

      {message ? (
        <p role="alert" className="text-center text-sm text-danger">
          {message}
        </p>
      ) : null}

      <p className="text-center text-xs text-muted">
        <Link href="/room" className="underline hover:text-foreground">
          Start a different game
        </Link>
      </p>
    </div>
  );
}

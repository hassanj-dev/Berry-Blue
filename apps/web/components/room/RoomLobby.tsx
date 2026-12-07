"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { GAMES, type RoomGame } from "@/lib/rooms/logic";
import { saveToken } from "./room-storage";

export function RoomLobby() {
  const router = useRouter();
  const [busy, setBusy] = useState<RoomGame | null>(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");

  async function create(game: RoomGame) {
    setError("");
    setBusy(game);
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ game }),
      });
      const data = (await response.json().catch(() => null)) as {
        code?: string;
        token?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.code || !data.token) {
        setError(data?.error ?? "Could not create the room. Try again.");
        setBusy(null);
        return;
      }
      saveToken(data.code, data.token);
      router.push("/room/" + data.code);
    } catch {
      setError("No connection. Try again.");
      setBusy(null);
    }
  }

  function join() {
    const clean = code
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (clean.length < 4) {
      setError("Type the room code your friend sent you.");
      return;
    }
    router.push("/room/" + clean);
  }

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="create-heading">
        <h2 id="create-heading" className="text-base font-semibold">
          Start a room
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {GAMES.map((game) => (
            <li
              key={game.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-foreground/5 p-4"
            >
              <div>
                <h3 className="text-lg font-semibold">{game.name}</h3>
                <p className="mt-1 text-sm text-muted">{game.blurb}</p>
              </div>
              <Button type="button" disabled={busy !== null} onClick={() => create(game.id)}>
                {busy === game.id ? "Making room..." : "Create room"}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="join-heading">
        <h2 id="join-heading" className="text-base font-semibold">
          Have a code?
        </h2>
        <div className="mt-3 flex max-w-sm gap-2">
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") join();
            }}
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="AB12K"
            aria-label="Room code"
            className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm uppercase tracking-widest focus-visible:outline-2 focus-visible:outline-brand"
          />
          <Button type="button" variant="secondary" onClick={join}>
            Join
          </Button>
        </div>
      </section>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

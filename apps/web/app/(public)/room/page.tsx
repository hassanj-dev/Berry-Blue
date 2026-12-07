import type { Metadata } from "next";
import { RoomLobby } from "@/components/room/RoomLobby";

export const metadata: Metadata = {
  title: "Play With Friends - Free Online Multiplayer Games",
  description:
    "Make a room, send the link on WhatsApp and play Tic-Tac-Toe or Connect 4 with a friend. No signup, no download.",
  alternates: { canonical: "/room" },
};

export default function RoomLobbyPage() {
  return (
    <main className="flex flex-col gap-6">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Play with friends</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Make a room and send the link to a friend on WhatsApp. When they open it, you are both in
          the same game. No signup and nothing to download.
        </p>
      </div>
      <RoomLobby />
    </main>
  );
}

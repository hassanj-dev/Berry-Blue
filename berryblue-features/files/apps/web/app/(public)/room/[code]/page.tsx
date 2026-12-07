import type { Metadata } from "next";
import { Suspense } from "react";
import { RoomClient } from "@/components/room/RoomClient";

// A private game link, not a page for search engines.
export const metadata: Metadata = {
  title: "Game Room",
  robots: { index: false, follow: false },
};

type Params = Promise<{ code: string }>;

// The page asks for no data itself. The code is read inside RoomContent, behind Suspense.
export default function RoomPage({ params }: { params: Params }) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-muted">Opening the room...</p>}>
        <RoomContent params={params} />
      </Suspense>
    </main>
  );
}

async function RoomContent({ params }: { params: Params }) {
  const { code } = await params;
  return <RoomClient code={code.toUpperCase().slice(0, 8)} />;
}

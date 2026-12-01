"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const subscribe = () => () => {};

// Renders into <body>, outside the layout and template, so the header, sidebar and footer never show.
export function NotFoundShell({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] overflow-y-auto overflow-x-hidden bg-[#0B0B0D] text-white">
      {children}
    </div>,
    document.body,
  );
}

export function GoBack() {
  const router = useRouter();

  function back() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat) return;
      if (window.history.length > 1) router.back();
      else router.push("/");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <button
      type="button"
      onClick={back}
      className="inline-flex h-9 items-center gap-2 rounded-lg px-2 text-sm text-neutral-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
      Go back
      <kbd className="hidden h-5 min-w-8 items-center justify-center rounded border border-white/15 border-b-2 bg-white/5 px-1.5 text-[11px] text-neutral-400 [@media(pointer:fine)]:inline-flex">
        Esc
      </kbd>
    </button>
  );
}

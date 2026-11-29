"use client";

import { PanelLeft, PanelLeftClose, X } from "lucide-react";
import { toggleSidebar, useSidebarOpen } from "@/lib/sidebar-store";

// The menu button in the header. Phone: opens the sidebar drawer. Desktop: pins the icon rail open.
export function MenuButton({ label }: { label: string }) {
  const open = useSidebarOpen();

  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={open}
      aria-controls="site-sidebar"
      onClick={toggleSidebar}
      className="order-1 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-foreground/10"
    >
      {open ? (
        <PanelLeftClose size={22} strokeWidth={1.75} aria-hidden="true" className="max-lg:hidden" />
      ) : (
        <PanelLeft size={22} strokeWidth={1.75} aria-hidden="true" />
      )}
      <X size={22} aria-hidden="true" className={open ? "lg:hidden" : "hidden"} />
    </button>
  );
}

import { useSyncExternalStore } from "react";

// "Pinned open" state of the sidebar, shared by the header menu button and the sidebar itself.
// Hover and keyboard focus are handled inside SidebarShell and do not use this store.
let open = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSidebarOpen(value: boolean) {
  if (open === value) return;
  open = value;
  listeners.forEach((listener) => listener());
}

export function toggleSidebar() {
  setSidebarOpen(!open);
}

export function useSidebarOpen() {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
}

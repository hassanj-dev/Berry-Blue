import { createLucideIcon } from "lucide-react";

// Pac-Man for ".io games": an open circle with a wedge for the mouth and a dot for the eye.
// Built with createLucideIcon, so it takes size and strokeWidth like every other icon in the sidebar.
export const IoIcon = createLucideIcon("Io", [
  ["path", { d: "M12 12 19.4 6.8A9 9 0 1 0 19.4 17.2Z", key: "pacman-body" }],
  ["circle", { cx: "11.5", cy: "7.5", r: "0.9", fill: "currentColor", key: "pacman-eye" }],
]);

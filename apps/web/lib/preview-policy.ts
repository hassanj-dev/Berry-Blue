// When may a preview video play? One place for the rules, used by the card hover and the hero banner.
// Everything here runs in the browser only (call it from effects and event handlers).

type Connection = { saveData?: boolean; effectiveType?: string };

// A real mouse (desktop, laptop). Phones and tablets say "hover: none".
export function isHoverDevice() {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

// false = do not download or play any preview video.
export function canPlayPreview() {
  if (document.documentElement.hasAttribute("data-low-internet")) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (!navigator.onLine) return false;

  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  if (connection?.saveData) return false;
  const type = connection?.effectiveType;
  if (type === "slow-2g" || type === "2g" || type === "3g") return false;

  return true;
}

// The fixed ad zones of the site (Google AdSense).
//
// Ads stay OFF until the values below are set in the web env. With no client id, or no slot id
// for a zone, that zone renders nothing at all. That is the state until AdSense approves the site.
//
//   NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-xxxxxxxxxxxxxxxx
//   NEXT_PUBLIC_ADSENSE_SLOT_FEED=1234567890
//   NEXT_PUBLIC_ADSENSE_SLOT_GAME_BELOW=1234567890
//
// Rules this file follows on purpose:
// - No zone above or next to the game. The game page zone sits below the "About" section, so it is
//   well over 150px from the game (AdSense advice for game pages).
// - No ad right before the pagination buttons (ads near navigation buttons cause accidental clicks).
// - No pre-roll / interstitial before a game starts. AdSense does not allow that.
// - No top-of-page banner: it would push the whole page down after load (layout shift).

export const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";

export type ZoneId = "feed" | "game-below";

export type Zone = {
  slot: string;
  // Height kept free for the ad, so the page does not jump when the ad loads.
  minHeight: number;
  // Empty space above the zone, in px.
  gapTop: number;
};

export const ZONES: Record<ZoneId, Zone> = {
  feed: {
    slot: process.env.NEXT_PUBLIC_ADSENSE_SLOT_FEED ?? "",
    minHeight: 120,
    gapTop: 0,
  },
  "game-below": {
    slot: process.env.NEXT_PUBLIC_ADSENSE_SLOT_GAME_BELOW ?? "",
    minHeight: 250,
    gapTop: 48,
  },
};

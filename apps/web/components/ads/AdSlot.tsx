"use client";

import { useEffect, useRef } from "react";
import { ADSENSE_CLIENT, ZONES, type ZoneId } from "@/lib/ad-zones";
import { useConsent } from "@/lib/consent";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

// The AdSense script is added once, and only after the visitor accepted ads.
let scriptAdded = false;

function addScript(client: string) {
  if (scriptAdded || document.querySelector("script[data-adsense]")) {
    scriptAdded = true;
    return;
  }
  scriptAdded = true;
  const script = document.createElement("script");
  script.async = true;
  script.crossOrigin = "anonymous";
  script.dataset.adsense = "1";
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
  document.head.appendChild(script);
}

// One fixed ad zone. Renders nothing unless AdSense is set up and the visitor accepted ads.
// inList: the zone is a full-width row inside a <ul> grid (it renders its own <li>).
export function AdSlot({
  zone,
  className = "",
  inList = false,
}: {
  zone: ZoneId;
  className?: string;
  inList?: boolean;
}) {
  const config = ZONES[zone];
  const consent = useConsent();
  const pushed = useRef(false);

  const enabled = ADSENSE_CLIENT !== "" && config.slot !== "" && consent?.ads === true;

  useEffect(() => {
    if (!enabled || pushed.current) return;
    pushed.current = true;
    addScript(ADSENSE_CLIENT);
    try {
      (window.adsbygoogle = window.adsbygoogle ?? []).push({});
    } catch (error) {
      console.error("AdSense failed:", error);
    }
  }, [enabled]);

  if (!enabled) return null;

  const box = (
    <aside
      aria-label="Advertisement"
      className={className}
      style={{ minHeight: config.minHeight, marginTop: config.gapTop }}
    >
      <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted">
        Advertisement
      </p>
      <ins
        className="adsbygoogle"
        style={{ display: "block", minHeight: config.minHeight }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={config.slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );

  return inList ? <li className="col-span-full">{box}</li> : box;
}

"use client";

import { Gamepad2, Home } from "lucide-react";
import { Geist } from "next/font/google";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const geist = Geist({ subsets: ["latin"], weight: ["400", "500"] });

const subscribe = () => () => {};

const css = `
.nf{--ease:cubic-bezier(0.22,1,0.36,1);--n:112px}
@media (min-width:640px){.nf{--n:180px}}

@keyframes nf-up{from{opacity:0;transform:translateY(var(--y,8px))}to{opacity:1;transform:none}}
@keyframes nf-slide{from{opacity:0;transform:translate(var(--x),12px)}to{opacity:1;transform:none}}
@keyframes nf-disc{from{opacity:0;transform:scale(.8) rotate(360deg)}to{opacity:1;transform:none}}
@keyframes nf-glitch{0%{transform:translateX(0)}50%{transform:translateX(var(--g))}100%{transform:translateX(0)}}
@keyframes nf-fade{from{opacity:0}to{opacity:1}}

.nf-up{animation:nf-up var(--d,400ms) var(--ease) var(--delay,0ms) backwards}
.nf-four{animation:nf-slide 500ms var(--ease) backwards}
.nf-four>span{display:block;animation:nf-glitch 150ms linear 1200ms backwards}
.nf-disc{animation:nf-disc 600ms var(--ease) 80ms backwards}

.nf-btn{
  display:inline-flex;align-items:center;justify-content:center;gap:8px;
  height:40px;width:100%;padding:0 20px;border-radius:10px;
  font-size:14px;font-weight:500;line-height:1;color:#fff;text-decoration:none;
  transition:background-color 150ms var(--ease),transform 100ms var(--ease);
}
@media (min-width:640px){.nf-btn{width:160px}}
.nf-btn:active{transform:scale(.98)}
.nf-btn:focus-visible{outline:2px solid rgba(255,255,255,.6);outline-offset:2px}
.nf-btn svg{transition:transform 150ms var(--ease)}
.nf-primary{background:#0000FF}
.nf-primary:hover{background:#1A1AFF}
.nf-primary:hover svg{transform:translateX(-2px)}
.nf-secondary{background:transparent;border:1px solid rgba(255,255,255,.2)}
.nf-secondary:hover{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.4)}
.nf-secondary:hover svg{transform:rotate(-8deg)}

.nf-key{
  display:inline-flex;align-items:center;justify-content:center;
  height:24px;min-width:32px;padding:0 8px;border-radius:6px;
  border:1px solid rgba(255,255,255,.08);border-bottom-width:2px;
  background:#18181B;color:#A1A1AA;font:inherit;font-size:12px;
  transition:transform 100ms var(--ease),background-color 100ms var(--ease);
}
.nf-key[data-down="true"]{transform:translateY(1px);background:#0F0F11;border-bottom-width:1px}

@media (prefers-reduced-motion:reduce){
  .nf-up,.nf-four,.nf-disc{animation:nf-fade 150ms linear backwards;animation-delay:0ms}
  .nf-four>span{animation:none}
  .nf-btn svg{transition:none}
  .nf-btn:hover svg{transform:none}
}
`;

function Truck() {
  return (
    <div aria-hidden="true" className="nf-truck">
      <div className="nf-body">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 198 93">
          <path
            className="nf-stroke nf-cab"
            strokeWidth={3}
            d="M135 22.5H177.264C178.295 22.5 179.22 23.133 179.594 24.0939L192.33 56.8443C192.442 57.1332 192.5 57.4404 192.5 57.7504V89C192.5 90.3807 191.381 91.5 190 91.5H135C133.619 91.5 132.5 90.3807 132.5 89V25C132.5 23.6193 133.619 22.5 135 22.5Z"
          />
          <path
            className="nf-stroke nf-window"
            strokeWidth={3}
            d="M146 33.5H181.741C182.779 33.5 183.709 34.1415 184.078 35.112L190.538 52.112C191.16 53.748 189.951 55.5 188.201 55.5H146C144.619 55.5 143.5 54.3807 143.5 53V36C143.5 34.6193 144.619 33.5 146 33.5Z"
          />
          <rect
            className="nf-stroke"
            strokeWidth={2}
            fill="#FFFCAB"
            rx={1}
            height={7}
            width={5}
            y={63}
            x={187}
          />
          <rect
            className="nf-stroke nf-tire-out"
            strokeWidth={2}
            rx={1}
            height={11}
            width={4}
            y={81}
            x={193}
          />
          <rect
            className="nf-stroke nf-cargo"
            strokeWidth={3}
            rx="2.5"
            height={90}
            width={121}
            y="1.5"
            x="6.5"
          />
          <rect
            className="nf-stroke nf-cargo"
            strokeWidth={2}
            rx={2}
            height={4}
            width={6}
            y={84}
            x={1}
          />
        </svg>
      </div>
      <div className="nf-tires">
        {[0, 1].map((n) => (
          <svg key={n} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 30 30">
            <circle className="nf-tire-out" strokeWidth={3} r="13.5" cy={15} cx={15} />
            <circle className="nf-tire-in" r={7} cy={15} cx={15} />
          </svg>
        ))}
      </div>
      <div className="nf-road" />
    </div>
  );
}
function Disc() {
  const spinRef = useRef<HTMLDivElement>(null);
  const hovered = useRef(false);

  useEffect(() => {
    const el = spinRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let angle = 0;
    let speed = 30; // 12s per turn
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const target = hovered.current ? 120 : 30; // 3s per turn on hover
      speed += (target - speed) * (1 - Math.exp(-dt * 6));
      angle = (angle + speed * dt) % 360;
      el.style.transform = `rotate(${angle}deg)`;
      frame = requestAnimationFrame(tick);
    };

    // Start once the entrance (80ms delay + 600ms) has finished.
    const start = window.setTimeout(() => {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }, 680);

    return () => {
      window.clearTimeout(start);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      className="nf-disc relative shrink-0"
      style={{
        width: "calc(var(--n) * 0.72)",
        height: "calc(var(--n) * 0.72)",
        filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.45))",
      }}
      onMouseEnter={() => (hovered.current = true)}
      onMouseLeave={() => (hovered.current = false)}
    >
      <div ref={spinRef} className="absolute inset-0">
        <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
          <circle cx="50" cy="50" r="48" fill="#0000FF" />
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.3"
            strokeWidth="2"
            strokeDasharray="3 17.94"
          />
          <circle
            cx="50"
            cy="50"
            r="30"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <circle cx="50" cy="14" r="2.5" fill="#fff" fillOpacity="0.6" />
          <circle cx="50" cy="50" r="17" fill="#0B0B0D" />
        </svg>
      </div>
      {/* Fixed highlight: it does not rotate, so the disc looks lit by a real light. */}
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden="true"
      >
        <path
          d="M35 8.7 A44 44 0 0 0 8.7 35"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.45"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function View() {
  const router = useRouter();
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.repeat) return;
      setPressed(true);
      timer = window.setTimeout(() => {
        setPressed(false);
        if (window.history.length > 1) window.history.back();
        else router.push("/");
      }, 100);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
    };
  }, [router]);

  const numerals = "font-medium leading-none tracking-[-0.04em] text-[#27272A] select-none";
  const numeralSize = { fontSize: "var(--n)" } as const;

  return (
    <div
      className={`${geist.className} nf fixed inset-0 z-[100] overflow-y-auto bg-[#0B0B0D] text-[#F5F5F7]`}
    >
      <style>{css}</style>
      <main className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center px-4 py-8 text-center">
        <div
          aria-hidden="true"
          className="flex items-center justify-center gap-[calc(var(--n)*0.06)]"
        >
          <div className="nf-four" style={{ ["--x" as string]: "-16px" }}>
            <span className={numerals} style={{ ...numeralSize, ["--g" as string]: "2px" }}>
              4
            </span>
          </div>
          <Disc />
          <div className="nf-four" style={{ ["--x" as string]: "16px", animationDelay: "0ms" }}>
            <span className={numerals} style={{ ...numeralSize, ["--g" as string]: "-2px" }}>
              4
            </span>
          </div>
        </div>

        <h1
          className="nf-up mt-6 text-[28px] font-normal leading-9"
          style={{ ["--delay" as string]: "160ms", ["--d" as string]: "400ms" }}
        >
          Page not found
        </h1>

        <p
          className="nf-up mt-3 text-base leading-6 text-[#A1A1AA]"
          style={{ ["--delay" as string]: "240ms" }}
        >
          The link may be broken, or the page was moved.
        </p>

        <div className="nf-up mt-8 flex justify-center" style={{ ["--delay" as string]: "280ms" }}>
          <Truck />
        </div>

        <div
          className="nf-up mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row"
          style={{ ["--delay" as string]: "320ms" }}
        >
          <Link href="/" className="nf-btn nf-primary">
            <Home size={16} strokeWidth={1.5} aria-hidden="true" />
            Back to home
          </Link>
          <Link href="/games" className="nf-btn nf-secondary">
            <Gamepad2 size={16} strokeWidth={1.5} aria-hidden="true" />
            Browse games
          </Link>
        </div>

        <p
          className="nf-up mt-6 flex items-center gap-2 text-xs text-[#71717A]"
          style={{ ["--delay" as string]: "400ms" }}
        >
          <kbd className="nf-key" data-down={pressed}>
            Esc
          </kbd>
          to go back
        </p>
      </main>
    </div>
  );
}

// Renders into <body>, outside the layout and template, so the header, sidebar and footer never show.
export function NotFoundView() {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return mounted ? createPortal(<View />, document.body) : null;
}

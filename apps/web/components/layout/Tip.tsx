import type { ReactNode } from "react";

// A small tooltip under an icon button. Shown on mouse hover and on keyboard focus (not on touch screens).
export function Tip({
  label,
  children,
  align = "center",
  className = "",
}: {
  label: string;
  children: ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
}) {
  const place =
    align === "start" ? "left-0" : align === "end" ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <span className={"group/tip relative inline-flex " + className}>
      {children}
      <span
        role="tooltip"
        className={
          "pointer-events-none absolute top-full z-50 mt-2 whitespace-nowrap rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-foreground opacity-0 shadow-lg transition-opacity duration-150 max-md:hidden group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 motion-reduce:transition-none " +
          place
        }
      >
        {label}
      </span>
    </span>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type NavLinkProps = {
  href: string;
  className?: string;
  activeClassName?: string;
  // Tooltip, used by the icon-only sidebar rail.
  title?: string;
  children: ReactNode;
};

export function NavLink({ href, className, activeClassName, title, children }: NavLinkProps) {
  const pathname = usePathname();
  // "/games" is active on "/games" and "/games/x", but not on "/games-old" or "/game/x".
  const active =
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return (
    <Link
      href={href}
      title={title}
      aria-current={active ? "page" : undefined}
      className={cn(className, active && activeClassName)}
    >
      {children}
    </Link>
  );
}

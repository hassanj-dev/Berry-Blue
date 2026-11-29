import { Shapes } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { categoryIcons } from "@/components/layout/category-icons";
import { Icon } from "@/components/layout/icons";
import { Logo } from "@/components/layout/Logo";
import { NavLink } from "@/components/layout/NavLink";
import { SidebarShell } from "@/components/layout/SidebarShell";
import { t } from "@/i18n";
import { getCategories } from "@/lib/games";
import { footerNav, sidebarNav } from "@/lib/nav";

// The icon stays in the same place whether the sidebar is a narrow rail or open (72px rail: 12px + 14px + 20px icon).
// NavLink sets aria-current="page" on the active item.
const itemClass =
  "flex h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-foreground/10 hover:text-foreground aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground lg:h-10 lg:gap-4 lg:px-3.5";

// In the rail the text is kept for screen readers only.
const labelClass = "truncate lg:group-data-[expanded=false]/sb:sr-only";

function IconBox({ children }: { children: React.ReactNode }) {
  return <span className="grid size-5 shrink-0 place-items-center">{children}</span>;
}

async function SidebarCategories() {
  const categories = await getCategories();
  if (categories.length === 0) return null;

  return (
    <nav aria-labelledby="sidebar-categories" className="border-t border-border pt-3">
      <h2
        id="sidebar-categories"
        className="mb-2 px-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted transition-opacity lg:group-data-[expanded=false]/sb:opacity-0"
      >
        {t("nav.categories")}
      </h2>
      <Suspense fallback={null}>
        <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
          {categories.map((category) => {
            const CategoryIcon = categoryIcons[category.slug] ?? Shapes;
            return (
              <li key={category.id}>
                <NavLink
                  href={"/category/" + category.slug}
                  className={itemClass}
                  title={category.name}
                >
                  <IconBox>
                    <CategoryIcon size={20} strokeWidth={1.75} aria-hidden="true" />
                  </IconBox>
                  <span className={labelClass}>{category.name}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </Suspense>
    </nav>
  );
}

export function Sidebar() {
  return (
    <>
      {/* Keeps the page clear of the 72px rail. The open panel floats over the page instead of pushing it. */}
      <div aria-hidden="true" className="hidden w-[4.5rem] shrink-0 lg:block" />

      <SidebarShell label={t("nav.menu")} header={<Logo className="h-8" />}>
        <nav aria-label={t("nav.main")}>
          <Suspense fallback={null}>
            <ul className="flex flex-col gap-1">
              {sidebarNav.map((item) => (
                <li key={item.href}>
                  <NavLink href={item.href} className={itemClass} title={t(item.labelKey)}>
                    <IconBox>
                      <Icon name={item.icon} />
                    </IconBox>
                    <span className={labelClass}>{t(item.labelKey)}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </Suspense>
        </nav>

        <Suspense fallback={null}>
          <SidebarCategories />
        </Suspense>

        <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 border-t border-border px-3.5 pt-3 text-xs lg:group-data-[expanded=false]/sb:hidden">
          {footerNav.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="text-muted hover:text-foreground">
                {t(item.labelKey)}
              </Link>
            </li>
          ))}
        </ul>
      </SidebarShell>
    </>
  );
}

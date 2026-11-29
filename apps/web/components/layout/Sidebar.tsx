import { Shapes, Tags } from "lucide-react";
import { Suspense } from "react";
import { AllCategoriesMenu } from "@/components/layout/AllCategoriesMenu";
import { categoryIcons } from "@/components/layout/category-icons";
import { Icon } from "@/components/layout/icons";
import { Logo } from "@/components/layout/Logo";
import { NavLink } from "@/components/layout/NavLink";
import { SidebarShell, SidebarSpacer } from "@/components/layout/SidebarShell";
import { t } from "@/i18n";
import { getCategoryTiles } from "@/lib/category-tiles";
import { getCategories } from "@/lib/games";
import { sidebarNav } from "@/lib/nav";

// The icon stays in the same place whether the sidebar is a narrow rail or open (72px rail: 12px + 14px + 20px icon).
// NavLink sets aria-current="page" on the active item. Blue is used for the active item only, icons stay grey.
// Every icon in the sidebar is 20px with a 1.75 stroke.
const itemClass =
  "flex h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-foreground/10 hover:text-foreground aria-[current=page]:bg-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary-foreground lg:h-10 lg:gap-4 lg:px-3.5";

// In the rail the text is kept for screen readers only.
const labelClass = "truncate lg:group-data-[expanded=false]/sb:sr-only";

const groupTitleClass =
  "mb-2 px-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted lg:group-data-[expanded=false]/sb:hidden";

function IconBox({ children }: { children: React.ReactNode }) {
  return <span className="grid size-5 shrink-0 place-items-center">{children}</span>;
}

const allCategoriesIcon = (
  <IconBox>
    <Tags size={20} strokeWidth={1.75} aria-hidden="true" />
  </IconBox>
);

// "All Categories": a mouse over it shows every category name (desktop). The names are read here
// on the server and handed to the small client component that draws the panel.
async function AllCategoriesItem() {
  const tiles = await getCategoryTiles();
  return (
    <AllCategoriesMenu
      items={tiles.map(({ slug, name, href }) => ({ slug, name, href }))}
      icon={allCategoriesIcon}
      itemClass={itemClass}
      labelClass={labelClass}
    />
  );
}

async function SidebarCategories() {
  const categories = await getCategories();
  if (categories.length === 0) return null;

  return (
    <nav aria-labelledby="sidebar-categories" className="border-t border-border pt-3">
      <h2 id="sidebar-categories" className={groupTitleClass}>
        {t("nav.categories")}
      </h2>
      <Suspense fallback={null}>
        <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
          {categories.map((category) => {
            const CategoryIcon = categoryIcons[category.slug] ?? Shapes;
            return (
              <li key={category.id}>
                <NavLink
                  href={"/categories/" + category.slug}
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
      <SidebarSpacer />

      <SidebarShell
        label={t("nav.menu")}
        closeLabel={t("nav.closeMenu")}
        header={<Logo className="h-8" />}
      >
        <nav aria-label={t("nav.main")}>
          <Suspense fallback={null}>
            <ul className="flex flex-col gap-1">
              {sidebarNav.flatMap((item) => {
                const row = (
                  <li key={item.href}>
                    <NavLink href={item.href} className={itemClass} title={t(item.labelKey)}>
                      <IconBox>
                        <Icon name={item.icon} strokeWidth={1.75} />
                      </IconBox>
                      <span className={labelClass}>{t(item.labelKey)}</span>
                    </NavLink>
                  </li>
                );

                // "All Categories" sits right under "All Games".
                if (item.href !== "/games") return [row];
                return [
                  row,
                  <Suspense
                    key="/categories"
                    fallback={
                      <li>
                        <NavLink href="/categories" className={itemClass} title="All Categories">
                          {allCategoriesIcon}
                          <span className={labelClass}>All Categories</span>
                        </NavLink>
                      </li>
                    }
                  >
                    <AllCategoriesItem />
                  </Suspense>,
                ];
              })}
            </ul>
          </Suspense>
        </nav>

        <Suspense fallback={null}>
          <SidebarCategories />
        </Suspense>
      </SidebarShell>
    </>
  );
}

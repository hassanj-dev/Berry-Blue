"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type KeyboardEvent } from "react";

export type CategorySearchItem = { label: string; href: string };

const MAX_RESULTS = 8;

// "Animal games" -> "animal". The word "games" is ignored on both sides.
const squash = (value: string) =>
  value
    .toLowerCase()
    .replace(/\bgames?\b/g, "")
    .replace(/[^a-z0-9]/g, "");

// A small search box that finds a category by name (animal, 3d, dress up...) and opens it.
export function CategorySearch({ items }: { items: CategorySearchItem[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const needle = squash(value);

  const matches = useMemo(() => {
    if (needle.length === 0) return [];
    const starts = items.filter((item) => squash(item.label).startsWith(needle));
    const inside = items.filter(
      (item) => !starts.includes(item) && squash(item.label).includes(needle),
    );
    return [...starts, ...inside].slice(0, MAX_RESULTS);
  }, [items, needle]);

  const visible = open && needle.length > 0;

  function go(href: string) {
    setOpen(false);
    setActive(-1);
    setValue("");
    router.push(href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (event.key === "Enter") {
      const chosen = matches[active] ?? matches[0];
      if (chosen) {
        event.preventDefault();
        go(chosen.href);
      }
      return;
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matches.length > 0) {
      event.preventDefault();
      const count = matches.length;
      setActive((current) =>
        event.key === "ArrowDown" ? (current + 1) % count : current <= 0 ? count - 1 : current - 1,
      );
    }
  }

  return (
    <div className="relative w-full sm:w-64">
      <Search
        size={16}
        strokeWidth={1.75}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        aria-label="Search categories"
        placeholder="Search categories"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm transition-colors placeholder:text-muted hover:bg-foreground/5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
      />

      {visible ? (
        // mousedown would take focus away from the input and close the list before the click lands.
        <ul
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-border bg-surface py-1 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted">No category found</li>
          ) : (
            matches.map((item, index) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => {
                    setOpen(false);
                    setValue("");
                  }}
                  className={
                    "block truncate px-3 py-2 text-sm " +
                    (index === active
                      ? "bg-background text-foreground"
                      : "text-muted hover:bg-background")
                  }
                >
                  {item.label}
                </Link>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}

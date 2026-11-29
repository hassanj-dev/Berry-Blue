"use client";

import { useState } from "react";

export type TagOption = { slug: string; name: string };

// Same shape the server makes: "Dress Up" -> "dress-up".
const clean = (raw: string) => raw.trim().toLowerCase().replace(/\s+/g, "-");

// A tags input with suggestions from the tag categories, so the spelling always matches a category slug.
export function TagPicker({
  name,
  defaultValue,
  options,
  className,
}: {
  name: string;
  defaultValue: string;
  options: TagOption[];
  className?: string | undefined;
}) {
  const [value, setValue] = useState(defaultValue);
  const [focused, setFocused] = useState(false);

  const parts = value.split(",");
  const typing = clean(parts[parts.length - 1] ?? "");
  const chosen = [...new Set(parts.map(clean).filter(Boolean))];
  const chosenSet = new Set(chosen);
  const known = new Set(options.map((option) => option.slug));
  const unknown = chosen.filter((tag) => !known.has(tag));

  const suggestions =
    typing === ""
      ? []
      : options
          .filter(
            (option) =>
              !chosenSet.has(option.slug) &&
              (option.slug.includes(typing) || clean(option.name).includes(typing)),
          )
          .slice(0, 10);

  // Replace the word that is being typed with the chosen tag.
  function pick(slug: string) {
    const done = parts
      .slice(0, -1)
      .map((part) => part.trim())
      .filter(Boolean);
    setValue([...done, slug].join(", ") + ", ");
  }

  function toggle(slug: string) {
    setValue(
      chosenSet.has(slug)
        ? chosen.filter((tag) => tag !== slug).join(", ")
        : [...chosen, slug].join(", "),
    );
  }

  const chip =
    "cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors hover:border-brand";

  return (
    <div className="flex flex-col gap-2">
      <input
        name={name}
        value={value}
        autoComplete="off"
        onChange={(event) => setValue(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={className}
      />

      {focused && suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((option) => (
            <button
              key={option.slug}
              type="button"
              // mousedown would blur the input and hide the suggestions before the click lands.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option.slug)}
              className={chip + " border-border bg-surface"}
            >
              {option.slug}
            </button>
          ))}
        </div>
      ) : null}

      {unknown.length > 0 && options.length > 0 ? (
        <p className="text-xs text-warning">
          Not in the category list: {unknown.join(", ")}. They still work as tags, but get no card
          on the Categories page.
        </p>
      ) : null}

      {options.length > 0 ? (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted">
            All tag categories ({options.length})
          </summary>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {options.map((option) => {
              const on = chosenSet.has(option.slug);
              return (
                <button
                  key={option.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(option.slug)}
                  className={
                    chip +
                    (on
                      ? " border-brand bg-brand text-brand-foreground"
                      : " border-border bg-surface")
                  }
                >
                  {option.slug}
                </button>
              );
            })}
          </div>
        </details>
      ) : null}
    </div>
  );
}

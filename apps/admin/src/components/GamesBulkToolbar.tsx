"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useFormStatus } from "react-dom";
import { deleteSelectedGames } from "@/lib/games-bulk-delete-action";

// Row checkboxes live in the server-rendered list. They point at this form with the `form` attribute.
const ROW = 'input[type="checkbox"][data-bulk-row]';
const MAX = 100;
export const BULK_FORM_ID = "bulk-delete-form";

function rowBoxes() {
  return Array.from(document.querySelectorAll<HTMLInputElement>(ROW));
}

function DeleteButton({
  disabled,
  onClick,
}: {
  disabled: boolean;
  onClick: (e: MouseEvent) => void;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      onClick={onClick}
      className="rounded-lg border border-danger/50 px-3 py-1.5 text-sm text-danger hover:bg-danger/10 disabled:opacity-50"
    >
      {pending ? "Deleting..." : "Delete selected"}
    </button>
  );
}

export function GamesBulkToolbar({ tab, category }: { tab: string; category: string }) {
  const [selected, setSelected] = useState(0);
  const [total, setTotal] = useState(0);
  const allRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => {
      const boxes = rowBoxes();
      const n = boxes.filter((b) => b.checked).length;
      const cap = Math.min(boxes.length, MAX);
      setTotal(boxes.length);
      setSelected(n);
      if (allRef.current) {
        allRef.current.checked = cap > 0 && n === cap;
        allRef.current.indeterminate = n > 0 && n < cap;
      }
    };
    sync();
    document.addEventListener("change", sync);
    return () => document.removeEventListener("change", sync);
  }, []);

  function toggleAll(checked: boolean) {
    rowBoxes().forEach((box, i) => {
      box.checked = checked && i < MAX;
    });
  }

  function confirmDelete(event: MouseEvent) {
    const boxes = rowBoxes().filter((b) => b.checked);
    const live = boxes.filter((b) => b.dataset.live === "1").length;
    const message =
      live > 0
        ? `Delete ${boxes.length} games permanently? ${live} of them are LIVE and will disappear from the site. This cannot be undone.`
        : `Delete ${boxes.length} games permanently? This cannot be undone.`;
    if (!window.confirm(message)) event.preventDefault();
  }

  return (
    <form
      id={BULK_FORM_ID}
      action={deleteSelectedGames}
      className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3"
    >
      <input type="hidden" name="tab" value={tab} />
      <input type="hidden" name="category" value={category} />

      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          ref={allRef}
          type="checkbox"
          onChange={(e) => toggleAll(e.target.checked)}
          className="size-4 accent-[var(--brand)]"
        />
        Select all{total > MAX ? ` (first ${MAX})` : " on this page"}
      </label>

      <span className="text-sm text-muted" aria-live="polite">
        {selected} selected
      </span>

      <div className="ml-auto">
        <DeleteButton disabled={selected === 0} onClick={confirmDelete} />
      </div>
    </form>
  );
}

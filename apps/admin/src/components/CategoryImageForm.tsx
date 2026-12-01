"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { fileClass } from "@/components/ui/Field";
import { changeCategoryImage, type CategoryImageState } from "@/lib/category-image-actions";

const initialState: CategoryImageState = { error: null };

export function CategoryImageForm({
  slug,
  name,
  imageUrl,
  removable,
}: {
  slug: string;
  name: string;
  imageUrl: string | null;
  removable: boolean;
}) {
  const [state, formAction, pending] = useActionState(changeCategoryImage, initialState);

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
    >
      <input type="hidden" name="slug" value={slug} />

      <div className="flex items-center gap-3">
        <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-border text-xs text-muted">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" className="size-full object-cover" />
          ) : (
            "No image"
          )}
        </span>
        <span className="min-w-0 break-words font-medium">{name}</span>
      </div>

      <input
        type="file"
        name="image"
        aria-label={`Image for ${name}`}
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className={fileClass}
      />

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save image"}
        </Button>
        {removable ? (
          <button
            type="submit"
            name="intent"
            value="remove"
            disabled={pending}
            className="text-sm text-danger hover:underline"
          >
            Remove
          </button>
        ) : null}
      </div>

      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

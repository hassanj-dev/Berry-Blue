"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClass, textareaClass } from "@/components/ui/Field";
import { addGameByLink, type AddGameState } from "@/lib/game-link-actions";

export type ProviderOption = { provider: string; display_name: string };
export type CategoryOption = { id: string; name: string };

const initialState: AddGameState = { error: null, values: {} };
const DEVICE_OPTIONS = ["desktop", "mobile", "tablet"];

export function AddGameByLinkForm({
  providers,
  categories,
}: {
  providers: ProviderOption[];
  categories: CategoryOption[];
}) {
  const [state, formAction, pending] = useActionState(addGameByLink, initialState);
  const v = state.values;
  const chosenDevices = (v.devices ?? "desktop").split(",");

  return (
    <form action={formAction} className="flex max-w-3xl flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">Game link</h2>

        <Field
          label="Embed link"
          hint="Paste only the link (https://...), for example the Embed Link from Playgama. Do not paste the <iframe> code."
        >
          <input
            name="embedUrl"
            type="url"
            required
            placeholder="https://"
            defaultValue={v.embedUrl ?? ""}
            className={inputClass}
          />
        </Field>

        <Field
          label="Provider"
          hint="Where the game comes from. Add a new one on the Providers page."
        >
          <select
            name="provider"
            required
            defaultValue={v.provider ?? providers[0]?.provider}
            className={inputClass}
          >
            {providers.map((p) => (
              <option key={p.provider} value={p.provider}>
                {p.display_name} ({p.provider})
              </option>
            ))}
          </select>
        </Field>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">Details</h2>

        <Field label="Title">
          <input
            name="title"
            required
            maxLength={100}
            defaultValue={v.title ?? ""}
            className={inputClass}
          />
        </Field>

        <Field
          label="Slug (optional)"
          hint="Lowercase letters, numbers and dashes. Left empty, it is made from the title."
        >
          <input
            name="slug"
            maxLength={80}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            autoComplete="off"
            defaultValue={v.slug ?? ""}
            className={inputClass}
          />
        </Field>

        <Field label="Description">
          <textarea
            name="description"
            rows={4}
            maxLength={2000}
            defaultValue={v.description ?? ""}
            className={textareaClass}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            <select
              name="categoryId"
              required
              defaultValue={v.categoryId ?? ""}
              className={inputClass}
            >
              <option value="" disabled>
                Choose a category
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Tags" hint="Separate with commas, for example zombie, co-op, shooting.">
            <input name="tags" defaultValue={v.tags ?? ""} className={inputClass} />
          </Field>
        </div>

        <Field
          label="Thumbnail link (optional)"
          hint="https:// only. You can also upload an image later with Edit."
        >
          <input
            name="thumbnailUrl"
            type="url"
            placeholder="https://"
            defaultValue={v.thumbnailUrl ?? ""}
            className={inputClass}
          />
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Works on</legend>
          <div className="flex flex-wrap gap-4">
            {DEVICE_OPTIONS.map((device) => (
              <label key={device} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="devices"
                  value={device}
                  defaultChecked={chosenDevices.includes(device)}
                  className="size-4 accent-[var(--brand)]"
                />
                {device}
              </label>
            ))}
          </div>
        </fieldset>
      </Card>

      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Adding..." : "Add to Moderation"}
        </Button>
        <Link href="/games" className="text-sm text-muted hover:text-foreground">
          Cancel
        </Link>
      </div>
    </form>
  );
}

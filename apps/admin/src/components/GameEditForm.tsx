"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { Field, fileClass, inputClass, textareaClass } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TagPicker, type TagOption } from "@/components/TagPicker";
import { cn } from "@/lib/cn";
import { updateGame, type EditGameState } from "@/lib/games-actions";
import { AiEnhancePanel } from "@/components/AiEnhancePanel";
import { MobileImagePanel } from "@/components/MobileImagePanel";

export type GameDefaults = {
  id: string;
  slug: string;
  title: string;
  description: string;
  metaTitle: string;
  metaDescription: string;
  thumbnailUrl: string;
  previewUrl: string;
  thumbFocusX: number;
  categoryIds: string[];
  tags: string;
  mobileThumbnailUrl: string;
};

export type CategoryOption = { id: string; name: string };

const initialState: EditGameState = { error: null };

// Same limits as the server (lib/games-actions.ts, lib/image-upload.ts). The server checks them again.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 12 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];

function isHttps(value: string) {
  if (value.trim() === "") return true;
  try {
    return new URL(value.trim()).protocol === "https:";
  } catch {
    return false;
  }
}

// "12 / 70". Turns amber near the limit. "ideal" is a soft target (for the Google title).
function Counter({ value, max, ideal }: { value: string; max: number; ideal?: number }) {
  const length = value.length;
  const warn = length >= max * 0.9 || (ideal !== undefined && length > ideal);
  return (
    <span
      aria-live="off"
      className={cn("text-xs tabular-nums", warn ? "text-warning" : "text-muted")}
    >
      {length} / {max}
    </span>
  );
}

function FieldError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <span role="alert" className="text-xs text-danger">
      {children}
    </span>
  );
}

function Label({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <span className="flex items-baseline justify-between gap-3">
      <span className="text-sm font-medium">{children}</span>
      {right}
    </span>
  );
}

export function GameEditForm({
  game,
  categories,
  tagOptions = [],
}: {
  game: GameDefaults;
  categories: CategoryOption[];
  tagOptions?: TagOption[] | undefined;
}) {
  const [state, formAction, pending] = useActionState(updateGame, initialState);

  const [title, setTitle] = useState(game.title);
  const [description, setDescription] = useState(game.description);
  const [metaTitle, setMetaTitle] = useState(game.metaTitle);
  const [metaDescription, setMetaDescription] = useState(game.metaDescription);
  // Main category first, then up to two extra ones ("" = not chosen).
  const [cats, setCats] = useState<string[]>([
    game.categoryIds[0] ?? "",
    game.categoryIds[1] ?? "",
    game.categoryIds[2] ?? "",
  ]);

  const [focus, setFocus] = useState(game.thumbFocusX);
  const [thumbLink, setThumbLink] = useState("");
  const [imageError, setImageError] = useState("");
  const [preview, setPreview] = useState(game.thumbnailUrl);
  const [localUrl, setLocalUrl] = useState<string | null>(null);

  const [mobileLocal, setMobileLocal] = useState<string | null>(null);
  const [mobileError, setMobileError] = useState("");
  const [removeMobile, setRemoveMobile] = useState(false);
  const mobileInput = useRef<HTMLInputElement>(null);

  const [videoLink, setVideoLink] = useState("");
  const [videoError, setVideoError] = useState("");
  const [removeVideo, setRemoveVideo] = useState(false);
  const [localVideo, setLocalVideo] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (mobileLocal) URL.revokeObjectURL(mobileLocal);
    },
    [mobileLocal],
  );

  const [titleTouched, setTitleTouched] = useState(false);
  const videoInput = useRef<HTMLInputElement>(null);

  // Free the temporary preview links of chosen files.
  useEffect(
    () => () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    },
    [localUrl],
  );
  useEffect(
    () => () => {
      if (localVideo) URL.revokeObjectURL(localVideo);
    },
    [localVideo],
  );

  const titleError = titleTouched && title.trim() === "" ? "Title is required." : "";
  const thumbLinkError = isHttps(thumbLink) ? "" : "The link must start with https://";
  const videoLinkError = isHttps(videoLink) ? "" : "The link must start with https://";
  const pickedCats = cats.filter(Boolean);
  const hasDuplicateCats = new Set(pickedCats).size !== pickedCats.length;
  const hasErrors =
    title.trim() === "" ||
    Boolean(thumbLinkError) ||
    Boolean(videoLinkError) ||
    Boolean(imageError) ||
    Boolean(videoError) ||
    Boolean(mobileError) ||
    cats[0] === "" ||
    hasDuplicateCats;

  // Same order as the server: a chosen file, then "remove", then a pasted link, else what is saved now.
  const pastedVideo = videoLink.trim() !== "" && !videoLinkError ? videoLink.trim() : "";
  const currentVideo = localVideo ?? (removeVideo ? "" : pastedVideo || game.previewUrl);

  return (
    <form action={formAction} className="flex max-w-6xl flex-col gap-5">
      <input type="hidden" name="gameId" value={game.id} />
      {removeVideo ? <input type="hidden" name="removePreview" value="1" /> : null}
      {removeMobile ? <input type="hidden" name="removeMobileThumbnail" value="1" /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
        {/* Left: the text of the game and its SEO */}
        <div className="flex min-w-0 flex-col gap-5">
          <Card className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">Details</h2>
            <AiEnhancePanel
              current={{ title, description, metaTitle, metaDescription }}
              tags={game.tags}
              categoryNames={pickedCats
                .map((id) => categories.find((c) => c.id === id)?.name ?? "")
                .filter(Boolean)}
              onApply={(field, value) => {
                if (field === "title") setTitle(value);
                else if (field === "description") setDescription(value);
                else if (field === "metaTitle") setMetaTitle(value);
                else setMetaDescription(value);
              }}
            />
            <label className="flex flex-col gap-1.5">
              <Label right={<Counter value={title} max={100} />}>Title</Label>
              <input
                name="title"
                required
                maxLength={100}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                onBlur={() => setTitleTouched(true)}
                aria-invalid={Boolean(titleError)}
                className={cn(inputClass, titleError && "border-danger")}
              />
              <FieldError>{titleError}</FieldError>
            </label>
            <label className="flex flex-col gap-1.5">
              <Label right={<Counter value={description} max={2000} />}>
                Description (shown on the game page)
              </Label>
              <textarea
                name="description"
                rows={6}
                maxLength={2000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={textareaClass}
              />
            </label>
          </Card>

          <Card className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">Category and tags</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1.5 text-sm font-medium">Categories</legend>
                {[0, 1, 2].map((i) => (
                  <select
                    key={i}
                    name="categoryIds"
                    required={i === 0}
                    aria-label={i === 0 ? "Main category" : `Extra category ${i}`}
                    value={cats[i] ?? ""}
                    onChange={(event) =>
                      setCats((prev) => {
                        const next = [...prev];
                        next[i] = event.target.value;
                        return next;
                      })
                    }
                    className={inputClass}
                  >
                    <option value="">{i === 0 ? "Choose the main category" : "None"}</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                ))}
                <span className="text-xs text-muted">
                  The first one is the main category. Up to 3, each only once.
                </span>
                <FieldError>{hasDuplicateCats ? "Pick each category only once." : ""}</FieldError>
              </fieldset>
              <Field
                label="Tags"
                hint="Separate with commas. Pick from the suggestions so the tag matches a category (for example cat, dress-up, 2-player)."
              >
                <TagPicker
                  name="tags"
                  defaultValue={game.tags}
                  options={tagOptions}
                  className={inputClass}
                />
              </Field>
            </div>
          </Card>

          <Card className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">SEO (Google)</h2>
            <label className="flex flex-col gap-1.5">
              <Label right={<Counter value={metaTitle} max={70} ideal={60} />}>Title tag</Label>
              <input
                name="metaTitle"
                maxLength={70}
                value={metaTitle}
                onChange={(event) => setMetaTitle(event.target.value)}
                className={inputClass}
              />
              <span className="text-xs text-muted">
                Up to 70 characters, about 60 is best. Leave empty to use the game title.
              </span>
            </label>
            <label className="flex flex-col gap-1.5">
              <Label right={<Counter value={metaDescription} max={160} />}>Meta description</Label>
              <textarea
                name="metaDescription"
                rows={3}
                maxLength={160}
                value={metaDescription}
                onChange={(event) => setMetaDescription(event.target.value)}
                className={textareaClass}
              />
              <span className="text-xs text-muted">
                Up to 160 characters. Leave empty to use the description above.
              </span>
            </label>
          </Card>
        </div>

        {/* Right: image, crop and video */}
        <div className="flex min-w-0 flex-col gap-5">
          <Card className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">Thumbnail</h2>

            <div className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-start gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-muted">Game card</span>
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-border bg-background">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt="Game card preview"
                    className="absolute inset-0 size-full object-cover"
                    style={{ objectPosition: `${focus}% 50%` }}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-muted">Game page and slider</span>
                <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-background">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt="Wide preview"
                    className="absolute inset-0 size-full object-cover"
                  />
                </div>
                <span className="text-xs text-muted">
                  The wide views are not affected by the focus.
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="thumbFocusX" className="text-sm font-medium">
                Card focus (which part of a wide image to show)
              </label>
              <input
                id="thumbFocusX"
                type="range"
                name="thumbFocusX"
                min={0}
                max={100}
                value={focus}
                onChange={(event) => setFocus(Number(event.target.value))}
                className="w-full accent-[var(--brand)]"
              />
              <div className="flex gap-2">
                {[
                  ["Left", 0],
                  ["Center", 50],
                  ["Right", 100],
                ].map(([label, value]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setFocus(value as number)}
                    className="cursor-pointer rounded-full border border-border px-3 py-1 text-xs hover:border-brand"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Upload a new image</span>
              <input
                type="file"
                name="thumbnail"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className={fileClass}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  setImageError("");
                  if (!file) {
                    setLocalUrl(null);
                    setPreview(game.thumbnailUrl);
                    return;
                  }
                  if (!IMAGE_TYPES.includes(file.type)) {
                    setImageError("Use a JPG, PNG, WebP, GIF or AVIF image.");
                  } else if (file.size > MAX_IMAGE_BYTES) {
                    setImageError("The image must be smaller than 5 MB.");
                  }
                  const url = URL.createObjectURL(file);
                  setLocalUrl(url);
                  setPreview(url);
                }}
              />
              <span className="text-xs text-muted">
                Best: at least 800 × 1000 px, subject in the centre. Large images are scaled down to
                1200 px. Max 5 MB.
              </span>
              <FieldError>{imageError}</FieldError>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Or paste an image link</span>
              <input
                name="thumbnailUrl"
                type="url"
                placeholder="https://"
                value={thumbLink}
                onChange={(event) => setThumbLink(event.target.value)}
                aria-invalid={Boolean(thumbLinkError)}
                className={cn(inputClass, thumbLinkError && "border-danger")}
              />
              <span className="text-xs text-muted">
                https:// only. Used only if no file is chosen. The thumbnail job downloads and
                optimises it.
              </span>
              <FieldError>{thumbLinkError}</FieldError>
            </label>
          </Card>

          <Card className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">Mobile image (square)</h2>
            <p className="-mt-2 text-xs text-muted">
              Phones show the game cards as squares. Upload a square image here, or leave it empty
              and phones use the thumbnail above.
            </p>

            <MobileImagePanel
              gameId={game.id}
              onGenerated={(file) => {
                const dt = new DataTransfer();
                dt.items.add(file);
                if (mobileInput.current) mobileInput.current.files = dt.files;
                setMobileError("");
                setRemoveMobile(false);
                setMobileLocal(URL.createObjectURL(file));
              }}
            />
            <div className="relative aspect-square w-40 overflow-hidden rounded-2xl border border-border bg-background">
              {mobileLocal || (!removeMobile && game.mobileThumbnailUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mobileLocal ?? game.mobileThumbnailUrl}
                  alt="Mobile image preview"
                  className="absolute inset-0 size-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center p-2 text-center text-xs text-muted">
                  {removeMobile ? "Will be removed when you save." : "No mobile image yet."}
                </div>
              )}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Upload a mobile image</span>
              <input
                ref={mobileInput}
                type="file"
                name="mobileThumbnail"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className={fileClass}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  setMobileError("");
                  if (!file) {
                    setMobileLocal(null);
                    return;
                  }
                  if (!IMAGE_TYPES.includes(file.type)) {
                    setMobileError("Use a JPG, PNG, WebP, GIF or AVIF image.");
                  } else if (file.size > MAX_IMAGE_BYTES) {
                    setMobileError("The image must be smaller than 5 MB.");
                  }
                  setRemoveMobile(false);
                  setMobileLocal(URL.createObjectURL(file));
                }}
              />
              <span className="text-xs text-muted">
                Square works best. Other shapes are cropped to a square (800 x 800). Max 5 MB.
              </span>
              <FieldError>{mobileError}</FieldError>
            </label>

            {game.mobileThumbnailUrl || mobileLocal ? (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={removeMobile}
                  onChange={(event) => {
                    setRemoveMobile(event.target.checked);
                    if (event.target.checked) {
                      setMobileLocal(null);
                      setMobileError("");
                      if (mobileInput.current) mobileInput.current.value = "";
                    }
                  }}
                  className="size-4 accent-[var(--brand)]"
                />
                Remove the mobile image
              </label>
            ) : null}
          </Card>

          <Card className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">Preview video</h2>
            <p className="-mt-2 text-xs text-muted">
              A short, silent clip. It plays on the card when a mouse is on it and in the home page
              banner.
            </p>

            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-background">
              {currentVideo ? (
                <video
                  key={currentVideo}
                  src={currentVideo}
                  poster={preview}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  className="absolute inset-0 size-full bg-black object-contain"
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center text-sm text-muted">
                  {removeVideo ? "The video will be removed when you save." : "No video yet."}
                </div>
              )}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Upload a video</span>
              <input
                ref={videoInput}
                type="file"
                name="previewVideo"
                accept="video/mp4,video/webm"
                className={fileClass}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  setVideoError("");
                  if (!file) {
                    setLocalVideo(null);
                    return;
                  }
                  if (!VIDEO_TYPES.includes(file.type)) {
                    setVideoError("Use an MP4 or WebM video.");
                  } else if (file.size > MAX_VIDEO_BYTES) {
                    setVideoError("The video must be smaller than 12 MB.");
                  }
                  setRemoveVideo(false);
                  setLocalVideo(URL.createObjectURL(file));
                }}
              />
              <span className="text-xs text-muted">
                MP4 or WebM, max 12 MB. 5 to 10 seconds is enough.
              </span>
              <FieldError>{videoError}</FieldError>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Or paste a video link</span>
              <input
                name="previewUrl"
                type="url"
                placeholder="https://"
                value={videoLink}
                onChange={(event) => setVideoLink(event.target.value)}
                aria-invalid={Boolean(videoLinkError)}
                className={cn(inputClass, videoLinkError && "border-danger")}
              />
              <span className="text-xs text-muted">
                https:// only. Used only if no file is chosen.
              </span>
              <FieldError>{videoLinkError}</FieldError>
            </label>

            {game.previewUrl || localVideo ? (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={removeVideo}
                  onChange={(event) => {
                    setRemoveVideo(event.target.checked);
                    if (event.target.checked) {
                      // The file wins over "remove" on the server, so the chosen file is dropped here.
                      setLocalVideo(null);
                      setVideoError("");
                      if (videoInput.current) videoInput.current.value = "";
                    }
                  }}
                  className="size-4 accent-[var(--brand)]"
                />
                Remove the current video
              </label>
            ) : null}
          </Card>
        </div>
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}

      {/* Stays at the bottom of the screen while the long form scrolls. */}
      <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-background/95 px-4 py-3 shadow-lg backdrop-blur">
        <Button type="submit" disabled={pending || hasErrors}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Link href="/games" className="text-sm text-muted hover:text-foreground">
          Cancel
        </Link>
        {hasErrors && !pending ? (
          <span className="ml-auto text-xs text-danger">Fix the highlighted fields to save.</span>
        ) : null}
      </div>
    </form>
  );
}

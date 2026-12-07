"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Field, inputClass, textareaClass } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TagPicker, type TagOption } from "@/components/TagPicker";
import { cn } from "@/lib/cn";
import { updateGame, type EditGameState } from "@/lib/games-actions";
import { AiEnhancePanel } from "@/components/AiEnhancePanel";
import { GameGuideEditor } from "@/components/GameGuideEditor";
import { MobileImagePanel } from "@/components/MobileImagePanel";
import { ThumbnailAiPanel } from "@/components/ThumbnailAiPanel";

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
  isPublished: boolean;
};

export type CategoryOption = { id: string; name: string };

const initialState: EditGameState = { error: null };

// The text fields that are kept as a draft, so a refresh does not lose them.
type DraftValues = {
  title: string;
  description: string;
  metaTitle: string;
  metaDescription: string;
  cats: string[];
  focus: number;
};

// Same limits as the server (lib/games-actions.ts, lib/image-upload.ts). The server checks them again.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 12 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif";

type MobileTab = "thumbnail" | "link" | "upload";
const MOBILE_TABS: { id: MobileTab; label: string }[] = [
  { id: "thumbnail", label: "From thumbnail" },
  { id: "link", label: "From link" },
  { id: "upload", label: "Upload" },
];

function isHttps(value: string) {
  if (value.trim() === "") return true;
  try {
    return new URL(value.trim()).protocol === "https:";
  } catch {
    return false;
  }
}

function clip(text: string, max: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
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

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 className="text-base font-semibold">{title}</h2>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

// A small badge that says what will happen to an image when the form is saved.
function Status({
  tone,
  children,
}: {
  tone: "new" | "remove" | "current" | "empty";
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
        tone === "new" && "border-brand text-brand",
        tone === "remove" && "border-danger text-danger",
        (tone === "current" || tone === "empty") && "border-border text-muted",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          tone === "new" && "bg-brand",
          tone === "remove" && "bg-danger",
          (tone === "current" || tone === "empty") && "bg-muted",
        )}
      />
      {children}
    </span>
  );
}

// A big, clear "choose a file" area. The real input is hidden but stays in the form.
function Dropzone({
  inputRef,
  name,
  accept,
  title,
  hint,
  fileName,
  onChange,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  name: string;
  accept: string;
  title: string;
  hint: string;
  fileName: string;
  onChange: (file: File | null) => void;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-dashed border-border px-4 py-5 text-center transition-colors focus-within:border-brand hover:border-brand">
      <span className="text-sm font-medium">{fileName || title}</span>
      <span className="text-xs text-muted">{fileName ? "Click to choose another file" : hint}</span>
      <input
        ref={inputRef}
        type="file"
        name={name}
        accept={accept}
        className="sr-only"
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
      />
    </label>
  );
}

const smallButton =
  "cursor-pointer rounded-full border border-border px-3 py-1 text-xs hover:border-brand";
const actionButton =
  "cursor-pointer rounded-full border border-border px-4 py-2 text-sm hover:border-brand disabled:cursor-not-allowed disabled:opacity-50";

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
  const [thumbFileName, setThumbFileName] = useState("");
  const [linkPreviewed, setLinkPreviewed] = useState(false);
  const [linkNote, setLinkNote] = useState("");
  const [videoLinkApplied, setVideoLinkApplied] = useState("");
  const thumbInput = useRef<HTMLInputElement>(null);

  const [mobileLocal, setMobileLocal] = useState<string | null>(null);
  const [mobileFileName, setMobileFileName] = useState("");
  const [mobileError, setMobileError] = useState("");
  const [removeMobile, setRemoveMobile] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>("thumbnail");
  const mobileInput = useRef<HTMLInputElement>(null);

  const [videoLink, setVideoLink] = useState("");
  const [videoError, setVideoError] = useState("");
  const [removeVideo, setRemoveVideo] = useState(false);
  const [localVideo, setLocalVideo] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState("");
  const videoInput = useRef<HTMLInputElement>(null);

  const [titleTouched, setTitleTouched] = useState(false);

  // Which button was pressed (Save changes or Publish), and the draft that is brought back after a refresh.
  const [intent, setIntent] = useState<"save" | "publish">("save");
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftReady, setDraftReady] = useState(false);

  // Free the temporary preview links of chosen files.
  useEffect(
    () => () => {
      if (mobileLocal) URL.revokeObjectURL(mobileLocal);
    },
    [mobileLocal],
  );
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

  // True when the text, categories or card focus differ from what is saved.
  const textDirty =
    title !== game.title ||
    description !== game.description ||
    metaTitle !== game.metaTitle ||
    metaDescription !== game.metaDescription ||
    focus !== game.thumbFocusX ||
    cats.some((id, index) => id !== (game.categoryIds[index] ?? ""));

  // True when something on the page is different from what is saved. (Tags are not counted.)
  const dirty =
    textDirty ||
    Boolean(localUrl) ||
    thumbLink.trim() !== "" ||
    Boolean(mobileLocal) ||
    removeMobile ||
    Boolean(localVideo) ||
    removeVideo ||
    videoLink.trim() !== "";

  // Same order as the server: a chosen file, then "remove", then a pasted link, else what is saved now.
  // A pasted video link is shown only after "Use this link" was pressed for that same link.
  const pastedVideo =
    videoLinkApplied !== "" && videoLinkApplied === videoLink.trim() && !videoLinkError
      ? videoLinkApplied
      : "";
  const currentVideo = localVideo ?? (removeVideo ? "" : pastedVideo || game.previewUrl);

  const hasMobileImage =
    Boolean(mobileLocal) || (!removeMobile && Boolean(game.mobileThumbnailUrl));

  // Back goes to the list this game belongs to.
  const backHref = game.isPublished ? "/games?tab=published" : "/games?tab=pending";
  const draftKey = `game-draft:${game.id}`;
  // Which saved version a draft was made from. A draft of an older version is thrown away.
  const draftBase = JSON.stringify([
    game.title,
    game.description,
    game.metaTitle,
    game.metaDescription,
    game.thumbFocusX,
    game.categoryIds,
  ]);

  // 1) After a refresh, bring back the unsaved text.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw) as { base?: string; values?: Partial<DraftValues> };
        const v = draft.values;
        if (
          draft.base === draftBase &&
          v &&
          typeof v.title === "string" &&
          typeof v.description === "string" &&
          typeof v.metaTitle === "string" &&
          typeof v.metaDescription === "string" &&
          Array.isArray(v.cats) &&
          typeof v.focus === "number"
        ) {
          setTitle(v.title);
          setDescription(v.description);
          setMetaTitle(v.metaTitle);
          setMetaDescription(v.metaDescription);
          setCats(v.cats.map(String));
          setFocus(v.focus);
          setDraftRestored(true);
        } else {
          window.localStorage.removeItem(draftKey);
        }
      }
    } catch {
      /* storage is not available: no draft */
    }
    setDraftReady(true);
  }, [draftKey, draftBase]);

  // 2) Keep the draft up to date while you type. It is removed when nothing differs from the saved game.
  useEffect(() => {
    if (!draftReady) return;
    try {
      if (textDirty) {
        const values: DraftValues = { title, description, metaTitle, metaDescription, cats, focus };
        window.localStorage.setItem(draftKey, JSON.stringify({ base: draftBase, values }));
      } else {
        window.localStorage.removeItem(draftKey);
      }
    } catch {
      /* storage is full or blocked: ignore */
    }
  }, [
    draftReady,
    draftKey,
    draftBase,
    textDirty,
    title,
    description,
    metaTitle,
    metaDescription,
    cats,
    focus,
  ]);

  // 3) Warn before closing the tab or refreshing with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function discardDraft() {
    setTitle(game.title);
    setDescription(game.description);
    setMetaTitle(game.metaTitle);
    setMetaDescription(game.metaDescription);
    setCats([game.categoryIds[0] ?? "", game.categoryIds[1] ?? "", game.categoryIds[2] ?? ""]);
    setFocus(game.thumbFocusX);
    setDraftRestored(false);
  }

  function chooseThumbnail(file: File | null) {
    setImageError("");
    if (!file) {
      setLocalUrl(null);
      setThumbFileName("");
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
    setThumbFileName(file.name);
    setLinkPreviewed(false);
    setPreview(url);
  }

  function chooseMobile(file: File | null) {
    setMobileError("");
    if (!file) {
      setMobileLocal(null);
      setMobileFileName("");
      return;
    }
    if (!IMAGE_TYPES.includes(file.type)) {
      setMobileError("Use a JPG, PNG, WebP, GIF or AVIF image.");
    } else if (file.size > MAX_IMAGE_BYTES) {
      setMobileError("The image must be smaller than 5 MB.");
    }
    setRemoveMobile(false);
    setMobileFileName(file.name);
    setMobileLocal(URL.createObjectURL(file));
  }

  // "Use this link" (thumbnail): checks that the picture loads, shows it, and drops a chosen file,
  // because on the server a chosen file wins over a pasted link.
  function applyThumbLink() {
    const url = thumbLink.trim();
    if (!url || thumbLinkError) return;
    setLinkNote("Checking the link...");
    const probe = new window.Image();
    probe.onload = () => {
      if (thumbInput.current) thumbInput.current.value = "";
      setLocalUrl(null);
      setThumbFileName("");
      setImageError("");
      setPreview(url);
      setLinkPreviewed(true);
      setLinkNote("");
    };
    probe.onerror = () => {
      setLinkNote(
        "The preview could not load here. The server may still be able to download it when you save.",
      );
    };
    probe.src = url;
  }

  // "Use this link" (video): shows the video from the link and drops a chosen file.
  function applyVideoLink() {
    const url = videoLink.trim();
    if (!url || videoLinkError) return;
    if (videoInput.current) videoInput.current.value = "";
    setLocalVideo(null);
    setVideoFileName("");
    setVideoError("");
    setRemoveVideo(false);
    setVideoLinkApplied(url);
  }

  // Puts a file made by the AI into a file input of the form, so it is saved with the rest.
  function putInInput(input: RefObject<HTMLInputElement | null>, file: File) {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    if (input.current) input.current.files = transfer.files;
  }

  return (
    <form action={formAction} className="flex max-w-6xl flex-col gap-5">
      <input type="hidden" name="gameId" value={game.id} />
      {/* Fallback for the clicked button. The button's own name/value (intent) wins on the server. */}
      <input type="hidden" name="intentState" value={intent} />
      {removeVideo ? <input type="hidden" name="removePreview" value="1" /> : null}
      {removeMobile ? <input type="hidden" name="removeMobileThumbnail" value="1" /> : null}

      {draftRestored ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm"
        >
          <span>
            Your unsaved text was restored after the refresh. Pictures and videos you chose cannot
            be restored.
          </span>
          <button type="button" className={smallButton} onClick={discardDraft}>
            Discard draft
          </button>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start">
        {/* Left: the text of the game and its SEO */}
        <div className="flex min-w-0 flex-col gap-5">
          <Card className="flex flex-col gap-4">
            <SectionTitle title="Details" hint="What players read on the game page." />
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
                rows={7}
                maxLength={2000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={textareaClass}
              />
            </label>
            <GameGuideEditor
              gameId={game.id}
              title={title}
              description={description}
              tags={game.tags}
              categoryNames={pickedCats
                .map((id) => categories.find((c) => c.id === id)?.name ?? "")
                .filter(Boolean)}
            />
          </Card>

          <Card className="flex flex-col gap-4">
            <SectionTitle
              title="Category and tags"
              hint="Players find the game through these. The first category is the main one."
            />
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
                <span className="text-xs text-muted">Up to 3, each only once.</span>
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
            <SectionTitle
              title="SEO (Google)"
              hint="How the game looks in Google search results."
            />

            {/* Live preview of the Google result */}
            <div className="flex flex-col gap-0.5 rounded-2xl border border-border bg-background/40 p-4">
              <span className="truncate text-xs text-muted">…/{game.slug}</span>
              <span className="text-lg leading-snug text-brand">
                {clip(metaTitle || title, 60) || "Title"}
              </span>
              <span className="text-sm leading-snug text-muted">
                {clip(metaDescription || description, 160) || "Description"}
              </span>
            </div>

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

        {/* Right: images and video */}
        <div className="flex min-w-0 flex-col gap-5">
          <Card className="flex flex-col gap-4">
            <SectionTitle
              title="Thumbnail"
              hint="The main picture. Cards use the tall version, the game page and slider use the wide version."
            />

            <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-start gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-muted">Card (4:5)</span>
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
                <span className="text-xs text-muted">Game page and slider (16:9)</span>
                <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-background">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt="Wide preview"
                    className="absolute inset-0 size-full object-cover"
                  />
                </div>
                <span className="text-xs text-muted">The wide view ignores the focus below.</span>
              </div>
            </div>

            {localUrl ? (
              <div className="flex flex-wrap items-center gap-2">
                <Status tone="new">New image chosen. Press Save changes to keep it.</Status>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => {
                    if (thumbInput.current) thumbInput.current.value = "";
                    chooseThumbnail(null);
                  }}
                >
                  Use the saved image
                </button>
              </div>
            ) : null}

            {linkPreviewed && !localUrl ? (
              <Status tone="new">This link will be used. Press Save changes to keep it.</Status>
            ) : null}

            <ThumbnailAiPanel
              gameId={game.id}
              link={thumbLink.trim() !== "" && !thumbLinkError ? thumbLink.trim() : ""}
              getChosenFile={() => thumbInput.current?.files?.[0] ?? null}
              onGenerated={(file) => {
                putInInput(thumbInput, file);
                chooseThumbnail(file);
              }}
            />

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
                    className={cn(smallButton, focus === value && "border-brand text-brand")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <Dropzone
              inputRef={thumbInput}
              name="thumbnail"
              accept={IMAGE_ACCEPT}
              title="Upload a new image"
              hint="Best: at least 800 x 1000 px, subject in the centre. Max 5 MB."
              fileName={thumbFileName}
              onChange={chooseThumbnail}
            />
            <FieldError>{imageError}</FieldError>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="thumbnailUrl" className="text-sm font-medium">
                Or paste an image link
              </label>
              <input
                id="thumbnailUrl"
                name="thumbnailUrl"
                type="url"
                placeholder="https://"
                value={thumbLink}
                onChange={(event) => {
                  setThumbLink(event.target.value);
                  setLinkNote("");
                  if (linkPreviewed) {
                    setLinkPreviewed(false);
                    setPreview(localUrl ?? game.thumbnailUrl);
                  }
                }}
                onKeyDown={(event) => {
                  // Enter must not submit the whole game form.
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyThumbLink();
                  }
                }}
                aria-invalid={Boolean(thumbLinkError)}
                className={cn(inputClass, thumbLinkError && "border-danger")}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={applyThumbLink}
                  disabled={thumbLink.trim() === "" || Boolean(thumbLinkError)}
                  className={actionButton}
                >
                  Use this link
                </button>
              </div>
              <span className="text-xs text-muted">
                https:// only. Use this link shows the picture above. Make with AI can also start
                from the link. The thumbnail job downloads and optimises it when you save.
              </span>
              <FieldError>{thumbLinkError}</FieldError>
              {linkNote ? (
                <span role="status" className="text-xs text-muted">
                  {linkNote}
                </span>
              ) : null}
            </div>
          </Card>

          <Card className="flex flex-col gap-4">
            <SectionTitle
              title="Mobile image (square)"
              hint="Phones show the game cards as squares. If you leave it empty, phones use the thumbnail."
            />

            {/* Always visible: the current image and what will happen when you save. */}
            <div className="flex items-start gap-4">
              <div className="relative aspect-square w-36 shrink-0 overflow-hidden rounded-2xl border border-border bg-background">
                {hasMobileImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={mobileLocal ?? game.mobileThumbnailUrl}
                    alt="Mobile image preview"
                    className="absolute inset-0 size-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 grid place-items-center p-2 text-center text-xs text-muted">
                    No image
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
                {mobileLocal ? (
                  <Status tone="new">New image. Press Save changes to keep it.</Status>
                ) : removeMobile ? (
                  <Status tone="remove">Will be removed when you save</Status>
                ) : game.mobileThumbnailUrl ? (
                  <Status tone="current">Current mobile image</Status>
                ) : (
                  <Status tone="empty">None yet. Phones use the thumbnail.</Status>
                )}
                {game.mobileThumbnailUrl || mobileLocal ? (
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={removeMobile}
                      onChange={(event) => {
                        setRemoveMobile(event.target.checked);
                        if (event.target.checked) {
                          setMobileLocal(null);
                          setMobileFileName("");
                          setMobileError("");
                          if (mobileInput.current) mobileInput.current.value = "";
                        }
                      }}
                      className="size-4 accent-[var(--brand)]"
                    />
                    Remove it
                  </label>
                ) : null}
              </div>
            </div>

            {/* One way to make it at a time. */}
            <div
              role="tablist"
              aria-label="How to make the mobile image"
              className="grid grid-cols-3 gap-1 rounded-full border border-border p-1"
            >
              {MOBILE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === tab.id}
                  onClick={() => setMobileTab(tab.id)}
                  className={cn(
                    "cursor-pointer rounded-full px-2 py-1.5 text-xs font-medium transition-colors",
                    mobileTab === tab.id
                      ? "bg-brand text-white"
                      : "text-muted hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <MobileImagePanel
              gameId={game.id}
              mode={mobileTab === "upload" ? "hidden" : mobileTab}
              onGenerated={(file) => {
                putInInput(mobileInput, file);
                chooseMobile(file);
              }}
            />

            {/* The file input stays in the form on every tab, because the AI result is put into it. */}
            <div className={mobileTab === "upload" ? "flex flex-col gap-1.5" : "hidden"}>
              <Dropzone
                inputRef={mobileInput}
                name="mobileThumbnail"
                accept={IMAGE_ACCEPT}
                title="Choose a file"
                hint="Square works best. Other shapes are cropped to a square (800 x 800). Max 5 MB."
                fileName={mobileFileName}
                onChange={chooseMobile}
              />
            </div>
            <FieldError>{mobileError}</FieldError>
          </Card>

          <Card className="flex flex-col gap-4">
            <SectionTitle
              title="Preview video"
              hint="A short, silent clip. It plays on the card when a mouse is on it and in the home page banner."
            />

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

            <Dropzone
              inputRef={videoInput}
              name="previewVideo"
              accept="video/mp4,video/webm"
              title="Upload a video"
              hint="MP4 or WebM, max 12 MB. 5 to 10 seconds is enough."
              fileName={videoFileName}
              onChange={(file) => {
                setVideoError("");
                if (!file) {
                  setLocalVideo(null);
                  setVideoFileName("");
                  return;
                }
                setVideoFileName(file.name);
                if (!VIDEO_TYPES.includes(file.type)) {
                  setVideoError("Use an MP4 or WebM video.");
                } else if (file.size > MAX_VIDEO_BYTES) {
                  setVideoError("The video must be smaller than 12 MB.");
                }
                setRemoveVideo(false);
                setLocalVideo(URL.createObjectURL(file));
              }}
            />
            <FieldError>{videoError}</FieldError>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="previewUrl" className="text-sm font-medium">
                Or paste a video link
              </label>
              <input
                id="previewUrl"
                name="previewUrl"
                type="url"
                placeholder="https://"
                value={videoLink}
                onChange={(event) => setVideoLink(event.target.value)}
                onKeyDown={(event) => {
                  // Enter must not submit the whole game form.
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyVideoLink();
                  }
                }}
                aria-invalid={Boolean(videoLinkError)}
                className={cn(inputClass, videoLinkError && "border-danger")}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={applyVideoLink}
                  disabled={videoLink.trim() === "" || Boolean(videoLinkError)}
                  className={actionButton}
                >
                  Use this link
                </button>
              </div>
              <span className="text-xs text-muted">
                https:// only. Use this link shows the video above. A chosen file is dropped.
              </span>
              <FieldError>{videoLinkError}</FieldError>
              {pastedVideo && !localVideo ? (
                <Status tone="new">This link will be used. Press Save changes to keep it.</Status>
              ) : null}
            </div>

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
                      setVideoFileName("");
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
        <Button
          type="submit"
          name="intent"
          value="save"
          variant="secondary"
          onClick={() => setIntent("save")}
          disabled={pending || hasErrors}
        >
          {pending && intent === "save" ? "Saving..." : "Save changes"}
        </Button>
        {game.isPublished ? (
          <span className="rounded-full border border-green-500/40 px-4 py-2 text-sm font-medium text-green-500">
            Live
          </span>
        ) : (
          <Button
            type="submit"
            name="intent"
            value="publish"
            onClick={() => setIntent("publish")}
            disabled={pending || hasErrors}
          >
            {pending && intent === "publish" ? "Publishing..." : "Publish"}
          </Button>
        )}
        <Link
          href={backHref}
          onClick={(event) => {
            if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) {
              event.preventDefault();
            }
          }}
          className="text-sm text-muted hover:text-foreground"
        >
          {game.isPublished ? "Back to published" : "Back to pending"}
        </Link>
        <span className="ml-auto flex items-center gap-2 text-xs">
          {hasErrors && !pending ? (
            <span className="text-danger">Fix the highlighted fields to save.</span>
          ) : dirty ? (
            <span className="flex items-center gap-1.5 text-warning">
              <span aria-hidden className="size-1.5 rounded-full bg-warning" />
              Unsaved changes
            </span>
          ) : (
            <span className="text-muted">All changes saved</span>
          )}
        </span>
      </div>
    </form>
  );
}

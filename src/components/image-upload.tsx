"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { IMAGE_KINDS, MAX_SOURCE_IMAGE_BYTES, type ImageKind } from "@/modules/media/images";
import { cx } from "./ui";

const noopSubscribe = () => () => {};

/** Crop shapes: avatars are square, banners 4:1, course banners 16:9. Everything else keeps its shape. */
const crop: Partial<Record<ImageKind, number>> = { avatar: 1, banner: 4, "course-banner": 16 / 9, photo: 1, cover: 16 / 9 };

/** Resize (and for some kinds centre-crop) a photo in the browser so uploads stay small on mobile data. */
async function prepare(file: File, kind: ImageKind): Promise<Blob> {
  const { maxWidth, maxHeight } = IMAGE_KINDS[kind];
  const bitmap = await createImageBitmap(file);
  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  const ratio = crop[kind];
  if (ratio) {
    if (sw / sh > ratio) {
      const w = Math.round(sh * ratio);
      sx = Math.round((sw - w) / 2);
      sw = w;
    } else {
      const h = Math.round(sw / ratio);
      sy = Math.round((sh - h) / 2);
      sh = h;
    }
  }
  const scale = Math.min(1, maxWidth / sw, maxHeight / sh);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext("2d")!;
  const keepAlpha = kind === "logo";
  if (!keepAlpha) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const type = keepAlpha ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  if (!blob) throw new Error("This browser could not process the image.");
  return blob;
}

type Props = {
  kind: ImageKind;
  /** Current image to show. */
  url?: string | null;
  /** For form use: hidden input that receives the new image id (or url with `valueAs="url"`). */
  name?: string;
  valueAs?: "id" | "url";
  label?: string;
  hint?: string;
  /** Show a remove button (profile photo and banner only). */
  removable?: boolean;
  className?: string;
};

export function ImageUpload({ kind, url, name, valueAs = "id", label, hint, removable, className }: Props) {
  const router = useRouter();
  const inputId = useId();
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [preview, setPreview] = useState<string | null>(url ?? null);
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "done" | "error"; text?: string }>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);
  const meta = IMAGE_KINDS[kind];
  const isPrivate = meta.private;

  async function onPick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setStatus({ kind: "error", text: "Choose a JPG, PNG or WebP image." });
    if (file.size > MAX_SOURCE_IMAGE_BYTES) return setStatus({ kind: "error", text: "That photo is too large (15 MB max)." });
    setStatus({ kind: "busy", text: "Uploading…" });
    try {
      const blob = await prepare(file, kind);
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("file", blob, kind === "logo" ? "image.png" : "image.jpg");
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as { id?: string; url?: string | null; error?: string };
      if (!res.ok || !json.id) throw new Error(json.error ?? "Upload failed. Please try again.");
      setPreview(URL.createObjectURL(blob));
      setValue(valueAs === "url" ? (json.url ?? "") : json.id);
      setStatus({ kind: "done", text: kind === "avatar" || kind === "banner" ? `${meta.label} updated.` : "Image ready. Save to keep it." });
      if (kind === "avatar" || kind === "banner") router.refresh();
    } catch (e) {
      setStatus({ kind: "error", text: e instanceof Error ? e.message : "Upload failed." });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove() {
    setStatus({ kind: "busy", text: "Removing…" });
    const res = await fetch(`/api/media?kind=${kind}`, { method: "DELETE" });
    if (res.ok) {
      setPreview(null);
      setStatus({ kind: "done", text: `${meta.label} removed.` });
      router.refresh();
    } else setStatus({ kind: "error", text: "Could not remove it." });
  }

  const round = kind === "avatar" || kind === "photo";
  const aspect = kind === "banner" ? "aspect-[4/1]" : kind === "course-banner" || kind === "cover" ? "aspect-video" : round ? "aspect-square" : "aspect-[4/3]";

  return (
    <div className={cx("space-y-2", className)}>
      {label && (
        <p className="text-sm font-semibold">
          {label}
        </p>
      )}
      {name && <input type="hidden" name={name} value={value} />}
      <label
        htmlFor={inputId}
        className={cx(
          "group relative flex cursor-pointer items-center justify-center overflow-hidden border-2 border-dashed border-line bg-mist text-center transition-colors hover:border-brand",
          round ? "size-28 rounded-full" : cx("w-full rounded-card", aspect),
          !ready && "pointer-events-none opacity-60",
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- user uploads of unknown size, served from our own route
          <img src={preview} alt={`${meta.label} preview`} className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 p-3 text-xs text-subtle">
            <ImagePlus className="size-6" aria-hidden />
            <span className="font-semibold text-ink">Choose image</span>
            <span>JPG, PNG or WebP</span>
          </span>
        )}
        {preview && (
          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-paper">
            <Camera className="size-3.5" aria-hidden /> Change
          </span>
        )}
        {status.kind === "busy" && (
          <span className="absolute inset-0 flex items-center justify-center bg-paper/70">
            <Loader2 className="size-6 animate-spin" aria-hidden />
          </span>
        )}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={!ready || status.kind === "busy"}
        data-testid={`image-input-${kind}`}
        aria-label={label ?? meta.label}
        onChange={(e) => onPick(e.target.files?.[0])}
      />
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {hint && <span className="text-subtle">{hint}</span>}
        {isPrivate && <span className="text-subtle">Only you and JesTech reviewers can see this.</span>}
        {removable && preview && status.kind !== "busy" && (
          <button type="button" onClick={remove} className="inline-flex items-center gap-1 text-subtle underline hover:text-ink">
            <Trash2 className="size-3.5" aria-hidden /> Remove
          </button>
        )}
      </div>
      {status.text && status.kind !== "busy" && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          data-testid={status.kind === "done" ? `image-done-${kind}` : undefined}
          className={cx("text-xs font-medium", status.kind === "error" ? "text-red-700" : "text-brand-ink")}
        >
          {status.text}
        </p>
      )}
    </div>
  );
}

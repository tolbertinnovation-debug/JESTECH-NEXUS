"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle2, CloudUpload, FileWarning } from "lucide-react";
import { canCompressVideo, compressVideo } from "@/lib/compress-video";
import { formatBytes } from "@/lib/format";
import { UPLOAD_TYPES, safeFileName, uploadTypeOf, type StorageMode, type UploadFormat } from "@/lib/storage";

type Status =
  | { kind: "idle" }
  | { kind: "compressing"; name: string; percent: number }
  | { kind: "uploading"; name: string; percent: number }
  | { kind: "done"; name: string; size: number; savedFrom?: number }
  | { kind: "error"; message: string };

const noopSubscribe = () => () => {};

/** Sets a form field's value as if the admin had typed it. */
function setField(id: string, value: string, onlyIfEmpty = false) {
  const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
  if (!el || (onlyIfEmpty && el.value)) return;
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Upload a library file. On success it fills in the resource's file link, size and format
 * (and the read-online link for PDFs), so the admin only has to press Save.
 */
type Props = {
  mode: StorageMode;
  maxBytes: number;
  /** Which kinds of file this box takes (default: library files). */
  only?: UploadFormat[];
  /** Ids of the form fields to fill in after the upload. */
  fields?: { url: string; size?: string; format?: string; readOnline?: string; duration?: string };
  /** Folder in cloud storage. */
  folder?: string;
  label?: string;
  testId?: string;
};

const FORMAT_WORDS: Record<UploadFormat, string> = {
  PDF: "PDF",
  EPUB: "EPUB",
  VIDEO: "MP4/WebM video",
  AUDIO: "MP3/M4A/OGG audio",
  CAPTIONS: "WebVTT subtitles (.vtt)",
};

/** Reads a video's length in the browser, without uploading anything. */
function videoSeconds(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (n: number | null) => {
      URL.revokeObjectURL(url);
      resolve(n);
    };
    v.preload = "metadata";
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? Math.round(v.duration) : null);
    v.onerror = () => done(null);
    v.src = url;
  });
}

export function FileUpload({
  mode,
  maxBytes,
  only = ["PDF", "EPUB", "VIDEO", "AUDIO"],
  fields = { url: "fileUrl", size: "sizeBytes", format: "format", readOnline: "readOnlineUrl" },
  folder = "library",
  label = "Upload a file",
  testId = "library-file-input",
}: Props) {
  const types = Object.entries(UPLOAD_TYPES).filter(([, v]) => only.includes(v.format));
  const accept = [...types.map(([t]) => t), ...types.map(([, v]) => `.${v.ext}`), ...(only.includes("VIDEO") ? [".m4v"] : [])].join(",");
  const words = only.map((f) => FORMAT_WORDS[f]).join(", ");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const skip = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // Until the page's JavaScript has loaded, picking a file would do nothing, so keep the button off.
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);

  if (mode === "none") {
    return (
      <p className="rounded-card border border-line bg-paper p-3 text-sm text-subtle">
        File uploads are not switched on yet: connect a Vercel Blob store to the project (see the deployment guide). You
        can still paste a link to a file below.
      </p>
    );
  }

  async function onPick(picked: File) {
    let file = picked;
    let type = uploadTypeOf(file.name, file.type);
    if (!type || !only.includes(UPLOAD_TYPES[type]!.format))
      return setStatus({ kind: "error", message: `Only these files can be uploaded here: ${words}.` });

    // Shrink videos on the device first: faster uploads, less storage, less data for learners.
    let savedFrom: number | undefined;
    if (UPLOAD_TYPES[type]!.format === "VIDEO" && canCompressVideo()) {
      const abort = new AbortController();
      skip.current = abort;
      setStatus({ kind: "compressing", name: file.name, percent: 0 });
      try {
        const result = await compressVideo(
          file,
          (f) => setStatus({ kind: "compressing", name: picked.name, percent: Math.round(f * 100) }),
          abort.signal,
        );
        if (result.compressed) {
          savedFrom = file.size;
          file = result.file;
          type = "video/mp4";
        }
      } catch {
        /* compression failed: upload the original instead */
      } finally {
        skip.current = null;
      }
    }

    if (file.size > maxBytes)
      return setStatus({
        kind: "error",
        message: `This file is ${formatBytes(file.size)}. The limit is ${formatBytes(maxBytes)}.`,
      });
    setStatus({ kind: "uploading", name: file.name, percent: 0 });

    let finished = false;
    try {
      let url: string;
      if (mode === "blob" || mode === "blob-presigned") {
        const client = await import("@vercel/blob/client");
        const send = mode === "blob" ? client.upload : client.uploadPresigned;
        const blob = await send(`${folder}/${safeFileName(file.name, type)}`, file, {
          access: "public",
          handleUploadUrl: "/api/uploads",
          contentType: type,
          multipart: file.size > 20 * 1024 * 1024,
          // The SDK throttles progress events, so one can arrive after the upload has finished.
          onUploadProgress: ({ percentage }) =>
            !finished &&
            setStatus({
              kind: "uploading",
              name: file.name,
              percent: Math.round(percentage),
            }),
        });
        finished = true;
        url = blob.url;
      } else {
        url = await uploadLocal(file, (percent) => setStatus({ kind: "uploading", name: file.name, percent }));
      }

      const format = UPLOAD_TYPES[type]!.format;
      setField(fields.url, url);
      if (fields.size) setField(fields.size, String(file.size));
      if (fields.format) setField(fields.format, format);
      if (fields.readOnline && format === "PDF") setField(fields.readOnline, url);
      if (fields.duration && format === "VIDEO") {
        const secs = await videoSeconds(file);
        if (secs) setField(fields.duration, String(secs));
      }
      setStatus({ kind: "done", name: file.name, size: file.size, savedFrom });
    } catch (e) {
      finished = true;
      setStatus({
        kind: "error",
        message: (e as Error).message || "Upload failed. Check your connection and try again.",
      });
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="rounded-card border border-dashed border-ink-soft bg-paper p-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
          <CloudUpload className="size-4" aria-hidden />
          {status.kind === "done" ? "Replace file" : label}
          <input
            ref={input}
            type="file"
            accept={accept}
            className="sr-only"
            data-testid={testId}
            disabled={!ready || status.kind === "uploading" || status.kind === "compressing"}
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) void onPick(f);
            }}
          />
        </label>
        <span className="text-xs text-subtle">
          {words} · up to {Math.round(maxBytes / 1048576)} MB
          {only.includes("VIDEO") && " · videos are made smaller on your device first"}
        </span>
      </div>

      <div aria-live="polite" className="mt-3 text-sm empty:hidden">
        {status.kind === "compressing" && (
          <div>
            <p className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 truncate">
                Making <strong>{status.name}</strong> smaller for mobile data… {status.percent}%
              </span>
              <button type="button" onClick={() => skip.current?.abort()} className="text-xs text-subtle underline hover:text-ink">
                Skip and upload as it is
              </button>
            </p>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-label="Compressing video"
              aria-valuenow={status.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full bg-ink-soft transition-[width]" style={{ width: `${status.percent}%` }} />
            </div>
            <p className="mt-1 text-xs text-subtle">Keep this page open. This happens on your device and uses no data.</p>
          </div>
        )}
        {status.kind === "uploading" && (
          <div>
            <p className="truncate">
              Uploading <strong>{status.name}</strong>… {status.percent}%
            </p>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-valuenow={status.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full bg-brand transition-[width]" style={{ width: `${status.percent}%` }} />
            </div>
          </div>
        )}
        {status.kind === "done" && (
          <p className="flex items-start gap-1.5" data-testid="upload-done">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0">
              Uploaded <strong className="break-all">{status.name}</strong> ({formatBytes(status.size)}
              {status.savedFrom ? `, made smaller from ${formatBytes(status.savedFrom)}` : ""}). Press{" "}
              <strong>Save</strong> to keep it.
            </span>
          </p>
        )}
        {status.kind === "error" && (
          <p className="flex items-start gap-1.5 text-red-700" role="alert">
            <FileWarning className="mt-0.5 size-4 shrink-0" aria-hidden />
            {status.message}
          </p>
        )}
      </div>
    </div>
  );
}

/** Uploads to this server's /api/uploads with progress (fetch can't report upload progress). */
function uploadLocal(file: File, onProgress: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body: { url?: string; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* not JSON */
      }
      if (xhr.status === 200 && body.url) resolve(body.url);
      else reject(new Error(body.error ?? `Upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

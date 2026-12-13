/**
 * Shrinks a lesson video in the browser before it is uploaded: 720p H.264 in an MP4 that starts
 * playing before it has fully downloaded. The sound is kept (re-encoded to AAC only when needed).
 * A 2-minute phone video of 60–100 MB usually ends up around 15–20 MB, which saves storage and
 * learners' mobile data.
 *
 * It uses the browser's own video encoder (WebCodecs), often hardware-accelerated on phones. When
 * the browser can't encode, or compressing wouldn't help, the original file is returned unchanged.
 */

/** Longest side of the output, in pixels (1280 = 720p landscape, or 720×1280 portrait). */
const MAX_SIDE = 1280;
const VIDEO_BITRATE = 1_200_000;
/** Videos already below this bitrate and size are left alone. */
const ALREADY_SMALL_BPS = 1_800_000;

export type CompressResult = { file: File; compressed: boolean; reason?: string };

export function canCompressVideo(): boolean {
  return typeof window !== "undefined" && "VideoEncoder" in window;
}

export async function compressVideo(
  file: File,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<CompressResult> {
  const original = (reason: string): CompressResult => ({ file, compressed: false, reason });
  if (!canCompressVideo()) return original("This browser can't compress video.");

  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) return original("No video track found.");

  const w = track.displayWidth;
  const h = track.displayHeight;
  const seconds = await input.computeDuration();
  const longSide = Math.max(w, h);
  if (seconds > 0 && longSide <= MAX_SIDE && (file.size * 8) / seconds <= ALREADY_SMALL_BPS)
    return original("The video is already small.");

  if (!(await mb.canEncodeVideo("avc"))) return original("This browser can't make MP4 video.");

  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const size = longSide > MAX_SIDE ? (w >= h ? { width: MAX_SIDE } : { height: MAX_SIDE }) : {};
  const conversion = await mb.Conversion.init({
    input,
    output,
    video: { ...size, codec: "avc", bitrate: VIDEO_BITRATE, forceTranscode: true },
    // Phone videos already have AAC sound, which is kept as it is (it's small). Other sound is re-encoded.
    audio: { codec: "aac" },
    showWarnings: false,
  });
  if (!conversion.isValid) return original("This video's format can't be compressed here.");
  // Never upload a silent copy: if the sound would be lost, keep the original.
  if (conversion.discardedTracks.some((d) => d.track.type === "audio"))
    return original("The sound couldn't be kept, so the original is used.");

  conversion.onProgress = (p) => onProgress(Math.min(1, Math.max(0, p)));
  const abort = () => void conversion.cancel();
  signal?.addEventListener("abort", abort, { once: true });
  try {
    await conversion.execute();
  } finally {
    signal?.removeEventListener("abort", abort);
  }
  if (signal?.aborted) return original("Compression was skipped.");

  const buffer = target.buffer;
  if (!buffer || buffer.byteLength >= file.size * 0.9) return original("Compressing wouldn't make it smaller.");
  const name = file.name.replace(/\.[^.]*$/, "") + ".mp4";
  return { file: new File([buffer], name, { type: "video/mp4" }), compressed: true };
}

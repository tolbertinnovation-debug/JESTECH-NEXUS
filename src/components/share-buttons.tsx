"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { cx } from "./ui";

const noopSubscribe = () => () => {};

/** Share links for WhatsApp, Facebook, X and LinkedIn, plus copy-link and the phone's own share sheet. */
export function ShareButtons({ url, title, text, compact }: { url: string; title: string; text?: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const canNativeShare = useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator !== "undefined" && "share" in navigator,
    () => false,
  );
  const message = `${title}${text ? ` — ${text}` : ""}`;
  const u = encodeURIComponent(url);
  const links = [
    { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`, className: "bg-[#25D366] text-ink" },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, className: "bg-[#1877F2] text-paper" },
    { label: "X", href: `https://x.com/intent/post?url=${u}&text=${encodeURIComponent(title)}`, className: "bg-ink text-paper" },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, className: "bg-[#0A66C2] text-paper" },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  const btn = cx("inline-flex items-center gap-1.5 rounded-full font-semibold", compact ? "min-h-9 px-3 text-xs" : "min-h-10 px-4 text-sm");
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Share">
      {canNativeShare && (
        <button type="button" className={cx(btn, "bg-brand text-ink")} onClick={() => navigator.share({ title, text: message, url }).catch(() => {})}>
          <Share2 className="size-4" aria-hidden /> Share
        </button>
      )}
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={cx(btn, l.className)}>
          {l.label}
        </a>
      ))}
      <button type="button" onClick={copy} className={cx(btn, "border border-line bg-paper text-ink hover:border-ink")}>
        {copied ? <Check className="size-4" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}

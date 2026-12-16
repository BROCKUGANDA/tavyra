"use client";
import { useState, type ChangeEvent } from "react";
import { TvBadge, cx } from "../../components/primitives";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Dedicated mobile evidence capture surface.
 * Capture UI only: uploads depend on the backend attachment pipeline.
 */
export function MobileEvidenceCapture({
  onCapture,
  accept = "image/*,application/pdf",
  maxBytes = 8_000_000,
  hint = "Capture a photo or choose a file. Uploads depend on the backend attachment pipeline.",
}: {
  onCapture: (file: File) => void;
  accept?: string;
  maxBytes?: number;
  hint?: string;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    if (!selected) {
      setFile(null);
      setError(null);
      return;
    }
    if (selected.size > maxBytes) {
      setFile(null);
      setError(`File is ${formatBytes(selected.size)} — the limit is ${formatBytes(maxBytes)}.`);
      return;
    }
    setFile(selected);
    setError(null);
    onCapture(selected);
  };

  return (
    <section aria-label="Evidence capture" className="flex flex-col gap-3 rounded-[var(--tvy-radius-lg)] border border-line-subtle bg-panel p-4">
      <div>
        <h3 className="tvy-h4 text-ink">Capture evidence</h3>
        <p className="tvy-body-s mt-1 text-ink-3">{hint}</p>
      </div>
      <label
        className={cx(
          "flex min-h-[var(--tvy-sizing-touchtarget)] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[var(--tvy-radius-md)] border border-dashed border-line-strong bg-[var(--tvy-color-surface-workspace)] px-4 py-6 text-center",
          "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--tvy-color-focus-ring)]",
        )}
      >
        <span className="text-[13px] font-semibold text-ink">Capture or choose evidence</span>
        <span className="tvy-micro text-ink-3">Images or PDF · up to {formatBytes(maxBytes)}</span>
        <input
          type="file"
          accept={accept}
          capture="environment"
          className="sr-only"
          aria-label="Capture evidence file"
          onChange={handleChange}
        />
      </label>
      {error && (
        <p role="alert" className="rounded-[var(--tvy-radius-sm)] border border-crit-line bg-crit-bg px-3 py-2 text-[12.5px] text-crit">
          {error}
        </p>
      )}
      {file && !error && (
        <div className="flex flex-wrap items-center gap-2">
          <TvBadge tone="success">selected</TvBadge>
          <span className="truncate text-[13px] text-ink-2">{file.name}</span>
          <span className="tvy-mono-s text-ink-3">{formatBytes(file.size)}</span>
        </div>
      )}
    </section>
  );
}

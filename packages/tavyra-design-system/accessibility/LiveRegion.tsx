"use client";
/** Polite screen-reader live region for route/status announcements. */
export function LiveRegion({ message }: { message: string }) {
  return <p className="sr-only" aria-live="polite">{message}</p>;
}

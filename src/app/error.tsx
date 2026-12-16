"use client";

import { RouteError } from "@tavyra/patterns/boundaries";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} />;
}

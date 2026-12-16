"use client";
import dynamic from "next/dynamic";
import { RouteSkeleton } from "@tavyra/patterns/loading";

const Relay3DView = dynamic(
  () => import("@/portal/views/relay-view").then((m) => ({ default: m.Relay3DView })),
  { ssr: false, loading: () => <RouteSkeleton variant="dashboard" /> },
);

export default function Page() {
  return <Relay3DView />;
}

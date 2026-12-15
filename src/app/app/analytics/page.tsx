"use client";
import { AnalyticsView } from "@/portal/views/analytics";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <AnalyticsView />;
}

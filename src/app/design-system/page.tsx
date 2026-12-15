"use client";
import { OverviewView } from "@/portal/views/foundation-views";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <OverviewView onNavigate={navigate} />;
}

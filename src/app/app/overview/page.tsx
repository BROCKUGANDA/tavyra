"use client";
import { RoleDashboard } from "@/portal/views/dashboards";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  if (!user) return null; // server layout redirects unauthenticated users first
  return <RoleDashboard role={user.role} onNavigate={navigate} />;
}

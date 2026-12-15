"use client";
import { AccountView } from "@/portal/views/dashboards";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <AccountView onNavigate={navigate} />;
}

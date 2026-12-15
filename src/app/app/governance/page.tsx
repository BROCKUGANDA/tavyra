"use client";
import { GovernanceView } from "@/portal/views/governance";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <GovernanceView />;
}

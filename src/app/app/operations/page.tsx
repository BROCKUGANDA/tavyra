"use client";
import { LiveOperations } from "@/portal/views/live-operations";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <LiveOperations />;
}

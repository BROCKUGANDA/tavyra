"use client";
import { AccessControlView } from "@/portal/views/access-control";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <AccessControlView />;
}

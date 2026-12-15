"use client";
import { FleetView } from "@/portal/views/fleet";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <FleetView />;
}

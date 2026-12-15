"use client";
import { Relay3DView } from "@/portal/views/relay-view";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <Relay3DView />;
}

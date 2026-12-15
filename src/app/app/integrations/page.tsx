"use client";
import { IntegrationsView } from "@/portal/views/integrations";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <IntegrationsView />;
}

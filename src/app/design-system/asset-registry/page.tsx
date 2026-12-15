"use client";
import { AssetRegistryView } from "@/portal/views/component-views";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <AssetRegistryView />;
}

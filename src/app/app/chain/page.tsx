"use client";
import { ChainView } from "@/portal/views/chain";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <ChainView />;
}

"use client";
import { TransparencyView } from "@/portal/views/transparency";
import { useAppNavigate } from "@/portal/app-shell";
import { useSession } from "@/lib/rbac";

export default function Page() {
  const navigate = useAppNavigate();
  const { user } = useSession();
  return <TransparencyView onNavigate={navigate} />;
}

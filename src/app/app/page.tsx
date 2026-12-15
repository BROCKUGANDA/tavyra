import { redirect } from "next/navigation";
import { hrefFor } from "@/lib/route-permissions";

/** /app index → command overview (server-side, no client flash). */
export default function AppIndex() {
  redirect(hrefFor("dashboard"));
}

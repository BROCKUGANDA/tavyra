import { Providers } from "@/portal/providers";
import { AppShell } from "@/portal/app-shell";
import { PrivacyView } from "@/portal/views/public-pages";

export default function Page() {
  return (
    <Providers>
      <AppShell routeId="privacy"><PrivacyView /></AppShell>
    </Providers>
  );
}

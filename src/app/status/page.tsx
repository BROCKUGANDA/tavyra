import { Providers } from "@/portal/providers";
import { AppShell } from "@/portal/app-shell";
import { StatusView } from "@/portal/views/public-pages";

export default function Page() {
  return (
    <Providers>
      <AppShell routeId="status"><StatusView /></AppShell>
    </Providers>
  );
}

import { Providers } from "@/portal/providers";
import { AppShell } from "@/portal/app-shell";
import { JudgeView } from "@/portal/views/public-pages";

export default function Page() {
  return (
    <Providers>
      <AppShell routeId="judge"><JudgeView /></AppShell>
    </Providers>
  );
}

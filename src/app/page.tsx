import { Providers } from "@/portal/providers";
import { LandingPage } from "@/portal/landing-page";

/** Public landing (Phase 4): real `/` route with providers + palette. */
export default function Home() {
  return (
    <Providers>
      <LandingPage />
    </Providers>
  );
}

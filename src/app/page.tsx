import { ThemeProvider } from "@/ds/theme";
import { ToastProvider } from "@/ds/overlays";
import { SessionProvider } from "@/lib/rbac";
import { Portal } from "@/portal/portal";

export default function Home() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <SessionProvider>
          <Portal />
        </SessionProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

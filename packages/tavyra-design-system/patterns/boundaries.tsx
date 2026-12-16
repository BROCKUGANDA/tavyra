"use client";
/**
 * TAVYRA error boundaries & route error presentation.
 * Components never expose stack traces or infrastructure detail; each failure
 * maps to a stable branded code with recoverability and a diagnostic reference.
 */
import { Component, Suspense, type ErrorInfo, type ReactNode } from "react";
import { ErrorState, TvErrorBoundary, type TavyraErrorCode } from "./errors";
import { RouteSkeleton } from "./loading";

/**
 * Map an unknown thrown error to a branded error code.
 * Network/status semantics only — never inspects secrets or internal details.
 */
export function mapNetworkError(error: unknown): TavyraErrorCode {
  if (error instanceof Error && error.name === "AbortError") return "UNEXPECTED_ERROR";
  if (error instanceof TypeError) return "CONNECTION_UNAVAILABLE";
  if (error instanceof Error && /fetch|network|offline/i.test(error.message)) return "CONNECTION_UNAVAILABLE";
  if (error && typeof error === "object" && "status" in error && typeof error.status === "number") {
    switch (error.status) {
      case 401:
        return "AUTHENTICATION_EXPIRED";
      case 403:
        return "PERMISSION_DENIED";
      case 422:
        return "DATA_VALIDATION_FAILED";
      case 429:
        return "INTEGRATION_DEGRADED";
      case 502:
      case 503:
      case 504:
        return "EXTERNAL_PROVIDER_UNAVAILABLE";
      default:
        return "UNEXPECTED_ERROR";
    }
  }
  return "UNEXPECTED_ERROR";
}

interface NetworkBoundaryProps {
  children: ReactNode;
  onRetry?: () => void;
}

interface NetworkBoundaryState {
  error: unknown;
}

/** Network request boundary — contains fetch/request failures as branded states. */
export class NetworkBoundary extends Component<NetworkBoundaryProps, NetworkBoundaryState> {
  state: NetworkBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): NetworkBoundaryState {
    return { error };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // Internal logging hook; never surface stack traces to the user.
    void error;
    void info;
  }

  retry = () => {
    this.setState({ error: null });
    this.props.onRetry?.();
  };

  render() {
    if (this.state.error) {
      const err = this.state.error;
      const diagnosticRef =
        err instanceof Error && "digest" in err && typeof err.digest === "string" ? err.digest : undefined;
      return <ErrorState code={mapNetworkError(err)} diagnosticRef={diagnosticRef} onRetry={this.retry} />;
    }
    return this.props.children;
  }
}

/** Suspense + error boundary combination with a layout-preserving skeleton fallback. */
export function LoadingBoundary({
  children,
  fallback,
  errorCode = "UNEXPECTED_ERROR",
}: {
  children: ReactNode;
  fallback?: ReactNode;
  errorCode?: TavyraErrorCode;
}) {
  return (
    <TvErrorBoundary code={errorCode}>
      <Suspense fallback={fallback ?? <RouteSkeleton variant="dashboard" />}>{children}</Suspense>
    </TvErrorBoundary>
  );
}

/** Route-level error presentation used by App Router error.tsx boundaries. */
export function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const code = mapNetworkError(error);
  return (
    <main id="tvy-main" className="tvy-scrollbox flex min-h-dvh items-center justify-center bg-canvas p-4" tabIndex={-1}>
      <div className="w-full max-w-[640px]">
        <ErrorState
          code={code}
          diagnosticRef={error.digest ?? "unavailable"}
          onRetry={reset}
          onSecondary={() => {
            // Full-document navigation is intentional for a root route error boundary.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign("/");
          }}
          secondaryLabel="Back to home"
        />
      </div>
    </main>
  );
}

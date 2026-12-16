"use client";
/**
 * TAVYRA error & boundary system.
 * Stable error codes, human explanations, recoverability and support paths.
 * Never exposes stack traces, secrets or infrastructure details.
 */
import { Component, type ErrorInfo, type ReactNode } from "react";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { TvButton, TvCard, TvBadge, cx, type BadgeTone } from "../components/primitives";

export type TavyraErrorCode =
  | "CONNECTION_UNAVAILABLE"
  | "AUTHENTICATION_EXPIRED"
  | "PERMISSION_DENIED"
  | "DATA_VALIDATION_FAILED"
  | "EXTERNAL_PROVIDER_UNAVAILABLE"
  | "UNEXPECTED_ERROR"
  | "INTEGRATION_DEGRADED"
  | "EVIDENCE_PROCESSING_FAILED"
  | "AGENT_EXECUTION_FAILED"
  | "PROOF_ANCHOR_PENDING"
  | "PROOF_ANCHOR_FAILED"
  | "BLOCKCHAIN_RECONCILIATION_REQUIRED";

export interface ErrorDefinition {
  code: TavyraErrorCode;
  title: string;
  explanation: string;
  recoverable: boolean;
  retryable: boolean;
  action: string;
  tone: BadgeTone;
  glyph: string;
}

/** Central, stable registry — UI copy is derived from here only. */
export const ERRORS: Record<TavyraErrorCode, ErrorDefinition> = {
  CONNECTION_UNAVAILABLE: {
    code: "CONNECTION_UNAVAILABLE", title: "Connection unavailable",
    explanation: "Your device cannot reach TAVYRA right now. Anything you saved locally is kept and will synchronize when the connection returns.",
    recoverable: true, retryable: true, action: "Reconnect", tone: "warning", glyph: "steward",
  },
  AUTHENTICATION_EXPIRED: {
    code: "AUTHENTICATION_EXPIRED", title: "Session expired",
    explanation: "Your secure session ended. Sign in again to continue; your work is saved.",
    recoverable: true, retryable: false, action: "Sign in", tone: "info", glyph: "juris",
  },
  PERMISSION_DENIED: {
    code: "PERMISSION_DENIED", title: "Permission required",
    explanation: "Your role does not include permission for this record or operation. Ask an organization administrator for the required access.",
    recoverable: false, retryable: false, action: "Back to overview", tone: "pending", glyph: "juris",
  },
  UNEXPECTED_ERROR: {
    code: "UNEXPECTED_ERROR", title: "Something went wrong",
    explanation: "The page could not finish loading. Your saved cases are unaffected. Retry the view; if the problem continues, share the diagnostic reference with support.",
    recoverable: true, retryable: true, action: "Try again", tone: "danger", glyph: "sera",
  },
  DATA_VALIDATION_FAILED: {
    code: "DATA_VALIDATION_FAILED", title: "Information needs review",
    explanation: "Something in the submitted information is incomplete or invalid. Nothing was lost — correct the highlighted fields and submit again.",
    recoverable: true, retryable: true, action: "Review entries", tone: "warning", glyph: "vera",
  },
  EXTERNAL_PROVIDER_UNAVAILABLE: {
    code: "EXTERNAL_PROVIDER_UNAVAILABLE", title: "External service unavailable",
    explanation: "A connected external system is temporarily unreachable. TAVYRA has queued the operation and will deliver it with an auditable receipt when service returns.",
    recoverable: true, retryable: true, action: "Retry now", tone: "warning", glyph: "atlas",
  },
  INTEGRATION_DEGRADED: {
    code: "INTEGRATION_DEGRADED", title: "Integration degraded",
    explanation: "A connected system is responding slowly or partially. Data may be stale; check the integration health panel before relying on synchronized values.",
    recoverable: true, retryable: true, action: "Open health", tone: "warning", glyph: "steward",
  },
  EVIDENCE_PROCESSING_FAILED: {
    code: "EVIDENCE_PROCESSING_FAILED", title: "Evidence processing failed",
    explanation: "The evidence item could not be processed. The original file is preserved unchanged; you can retry or request manual review.",
    recoverable: true, retryable: true, action: "Retry processing", tone: "warning", glyph: "vera",
  },
  AGENT_EXECUTION_FAILED: {
    code: "AGENT_EXECUTION_FAILED", title: "Agent run failed",
    explanation: "An agent run stopped before completing. Completed stages and all evidence are preserved; the run can be resumed from the last checkpoint.",
    recoverable: true, retryable: true, action: "Resume from checkpoint", tone: "danger", glyph: "sera",
  },
  PROOF_ANCHOR_PENDING: {
    code: "PROOF_ANCHOR_PENDING", title: "Proof anchoring in progress",
    explanation: "The cryptographic commitment is queued for anchoring according to the blockchain policy. This status resolves on finality — no action is needed.",
    recoverable: true, retryable: false, action: "View status", tone: "info", glyph: "relay-core",
  },
  PROOF_ANCHOR_FAILED: {
    code: "PROOF_ANCHOR_FAILED", title: "Proof anchoring failed",
    explanation: "The anchoring transaction did not confirm. The commitment remains intact and will be re-submitted automatically; no case data is affected.",
    recoverable: true, retryable: true, action: "Re-submit", tone: "danger", glyph: "relay-core",
  },
  BLOCKCHAIN_RECONCILIATION_REQUIRED: {
    code: "BLOCKCHAIN_RECONCILIATION_REQUIRED", title: "Reconciliation required",
    explanation: "A difference between local records and the chain ledger was detected. An authorized operator must review the reconciliation report before continuing.",
    recoverable: true, retryable: false, action: "Open reconciliation", tone: "pending", glyph: "vectra",
  },
};

/** Branded error state — the single sanctioned error presentation. */
export function ErrorState({
  code, diagnosticRef, onRetry, onSecondary, secondaryLabel, compact,
}: {
  code: TavyraErrorCode;
  /** Correlation/diagnostic reference surfaced to support — never a stack trace. */
  diagnosticRef?: string;
  onRetry?: () => void;
  onSecondary?: () => void;
  secondaryLabel?: string;
  compact?: boolean;
}) {
  const def = ERRORS[code];
  return (
    <TvCard
      as="section"
      elevation="medium"
      padding={compact ? "p-4" : "p-8"}
      className="flex flex-col items-center gap-4 text-center"
      role="alert"
      aria-live="assertive"
    >
      <span className={cx(
        "flex h-14 w-14 items-center justify-center rounded-full border",
        def.tone === "danger" ? "border-crit-line bg-crit-bg" : def.tone === "warning" ? "border-warn-line bg-warn-bg" : "border-info-line bg-info-bg"
      )}>
        <RelayGlyph glyph={def.glyph} size={30} className={def.tone === "danger" ? "text-crit" : def.tone === "warning" ? "text-warn" : "text-info"} />
      </span>
      <div className="flex flex-col items-center gap-1.5">
        <h3 className="tvy-h4 text-ink">{def.title}</h3>
        <p className="tvy-body-s max-w-[56ch] leading-[1.6] text-ink-2">{def.explanation}</p>
      </div>
      <div className="flex items-center gap-2">
        <TvBadgeMono>{def.code}</TvBadgeMono>
        {diagnosticRef && <TvBadgeMono>ref {diagnosticRef}</TvBadgeMono>}
        <TvBadge tone={def.recoverable ? "success" : "neutral"}>
          {def.recoverable ? "recoverable" : "requires review"}
        </TvBadge>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {def.retryable && onRetry && <TvButton variant="primary" icon="int-sync" onClick={onRetry}>{def.action}</TvButton>}
        {!def.retryable && onRetry && <TvButton variant="primary" icon="nav-route" onClick={onRetry}>{def.action}</TvButton>}
        {onSecondary && <TvButton variant="secondary" onClick={onSecondary}>{secondaryLabel ?? "Support"}</TvButton>}
      </div>
      <p className="tvy-micro text-ink-3">Reference this code and diagnostic ID when contacting support. Technical details are logged internally, never shown here.</p>
    </TvCard>
  );
}

function TvBadgeMono({ children }: { children: ReactNode }) {
  return (
    <span className="tvy-mono-s rounded-[var(--tvy-radius-xs)] border border-line-subtle bg-[var(--tvy-color-surface-sunken)] px-1.5 py-0.5 text-[11px] text-ink-2">
      {children}
    </span>
  );
}

/* ------------------------------ Error boundaries ----------------------------- */

interface BoundaryProps {
  children: ReactNode;
  code?: TavyraErrorCode;
  label?: string;
  /** Compact boundaries (widgets) fall back inside the layout; route boundaries replace it. */
  fallback?: (retry: () => void) => ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
}

interface BoundaryState {
  error: Error | null;
}

export class TvErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Integrate Sentry/OTel here. Never surface internals to the user.
    this.props.onError?.(error, info);
  }

  retry = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback(this.retry);
      return (
        <div className="p-4">
          <ErrorState
            code={this.props.code ?? "DATA_VALIDATION_FAILED"}
            compact
            onRetry={this.retry}
          />
        </div>
      );
    }
    return this.props.children;
  }
}

/** Specialized: 3D scene boundary keeps the rest of the app alive. */
export function SceneErrorBoundary({ children, staticFallback }: { children: ReactNode; staticFallback: ReactNode }) {
  return (
    <TvErrorBoundary
      code="DATA_VALIDATION_FAILED"
      fallback={(retry) => (
        <div className="relative">
          {staticFallback}
          <div className="absolute inset-x-0 bottom-3 flex justify-center">
            <TvButton variant="secondary" size="sm" icon="int-sync" onClick={retry}>
              Restore 3D scene
            </TvButton>
          </div>
        </div>
      )}
    >
      {children}
    </TvErrorBoundary>
  );
}

/** Specialized: connector execution boundary contains integration failures. */
export function ConnectorBoundary({ children, connectorName }: { children: ReactNode; connectorName: string }) {
  return (
    <TvErrorBoundary
      code="EXTERNAL_PROVIDER_UNAVAILABLE"
      fallback={(retry) => (
        <TvCard elevation="flat" padding="p-4" className="flex flex-col gap-2 border-warn-line bg-warn-bg">
          <div className="flex items-center gap-2">
            <TavyraIcon name="sys-dot-warn" size={15} className="text-warn" />
            <p className="text-[13px] font-semibold text-ink">Connector unavailable — {connectorName}</p>
          </div>
          <p className="tvy-body-s text-ink-2">This failure is contained. Core TAVYRA operations continue unaffected.</p>
          <div><TvButton variant="secondary" size="sm" icon="int-sync" onClick={retry}>Retry connector</TvButton></div>
        </TvCard>
      )}
    >
      {children}
    </TvErrorBoundary>
  );
}

/** Offline notice with honest local-queue semantics. */
export function OfflineNotice({ queued = 0, onOpenQueue }: { queued?: number; onOpenQueue?: () => void }) {
  return (
    <div role="status" className="flex items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg px-4 py-2.5">
      <div className="flex items-center gap-2.5">
        <TavyraIcon name="int-plug" size={15} className="text-warn" />
        <p className="text-[12.5px] text-ink">Connection unavailable. New information remains saved locally pending synchronization.</p>
      </div>
      {queued > 0 && (
        <button onClick={onOpenQueue} className="tvy-mono-s shrink-0 text-warn underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--tvy-color-focus-ring)]">
          {queued} queued
        </button>
      )}
    </div>
  );
}

/** Permission-denied empty panel that explains the missing permission without leaking records. */
export function PermissionDeniedPanel({ permission, onBack }: { permission: string; onBack?: () => void }) {
  return (
    <EmptyStateLike
      icon="sec-lock"
      title="Permission required"
      body={`Your role does not include ${permission}. Request access from an organization administrator — protected records are not revealed here.`}
      action={onBack && <TvButton variant="secondary" size="sm" icon="nav-route" onClick={onBack}>Back</TvButton>}
    />
  );
}

function EmptyStateLike({ icon, title, body, action }: { icon: string; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--tvy-radius-lg)] border border-dashed border-line px-8 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink-3">
        <TavyraIcon name={icon} size={20} />
      </span>
      <div>
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <p className="mx-auto mt-1 max-w-[48ch] text-[13px] leading-[1.55] text-ink-3">{body}</p>
      </div>
      {action}
    </div>
  );
}

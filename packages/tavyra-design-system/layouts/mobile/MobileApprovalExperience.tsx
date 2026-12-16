"use client";
import { useEffect, useState } from "react";
import { RelayGlyph } from "@tavyra/glyphs";
import { TvBadge, TvButton } from "../../components/primitives";
import { TvDrawer } from "../../components/overlays";
import type { ApprovalRequest } from "../../components/domain";

/**
 * Dedicated mobile approval experience — full-width drawer with sticky
 * safe-area action bar and a second confirmation step for irreversible actions.
 */
export function MobileApprovalExperience({
  request,
  open,
  onOpenChange,
  onApprove,
  onReject,
  onModify,
}: {
  request: ApprovalRequest;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApprove: () => void;
  onReject: () => void;
  onModify?: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!open) setConfirming(false);
  }, [open, request.id]);

  const approve = () => {
    if (!request.reversible && !confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    onApprove();
    onOpenChange(false);
  };

  return (
    <TvDrawer open={open} onOpenChange={onOpenChange} title="Action approval" side="right" size="full">
      <div className="flex min-h-full flex-col gap-4" aria-label={`Approval request ${request.id}`}>
        <header className="flex items-start gap-3">
          <RelayGlyph glyph={request.glyph} size={36} className="text-accent-text" animated />
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-semibold text-ink">{request.action}</h3>
            <p className="tvy-body-s text-ink-3">Proposed by {request.requestedBy} · {request.requestedAt}</p>
          </div>
          <TvBadge tone={request.risk === "critical" ? "danger" : request.risk === "high" ? "warning" : "info"} dot>
            {request.risk} risk
          </TvBadge>
        </header>

        <p className="tvy-body-s leading-[1.6] text-ink-2">{request.summary}</p>

        <dl className="flex flex-col gap-2 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-[var(--tvy-color-surface-workspace)] p-3 text-[12.5px]">
          <div className="flex gap-2"><dt className="tvy-micro w-20 shrink-0 pt-0.5 text-ink-3">Policy</dt><dd className="tvy-mono-s text-ink-2">{request.policy}</dd></div>
          <div className="flex gap-2"><dt className="tvy-micro w-20 shrink-0 pt-0.5 text-ink-3">Reversible</dt><dd className="text-ink-2">{request.reversible ? "Yes" : "No — irreversible external commitment"}</dd></div>
          <div className="flex gap-2">
            <dt className="tvy-micro w-20 shrink-0 pt-0.5 text-ink-3">Evidence</dt>
            <dd className="flex flex-wrap gap-1.5">
              {request.evidenceRefs.map((r) => (
                <span key={r} className="tvy-mono-s rounded border border-line-subtle bg-panel px-1.5 py-0.5 text-ink-2">{r}</span>
              ))}
            </dd>
          </div>
        </dl>

        {confirming && !request.reversible && (
          <p role="alert" className="rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg p-3 text-[12.5px] font-semibold text-ink">
            This action is irreversible. Tap “Confirm action” to authorize the external commitment.
          </p>
        )}

        <div className="sticky bottom-0 mt-auto flex flex-col gap-2 border-t border-line-subtle bg-workspace pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {confirming && !request.reversible ? (
            <>
              <TvButton variant="danger" full haptic="criticalConfirmation" onClick={approve}>Confirm action</TvButton>
              <TvButton variant="ghost" full onClick={() => setConfirming(false)}>Cancel</TvButton>
            </>
          ) : (
            <>
              <TvButton variant="primary" full haptic="criticalConfirmation" onClick={approve}>Approve proposal</TvButton>
              <div className="flex gap-2">
                {onModify && <TvButton variant="secondary" className="flex-1" onClick={onModify}>Modify</TvButton>}
                <TvButton variant="danger" className="flex-1" haptic="warning" onClick={() => { onReject(); onOpenChange(false); }}>Reject</TvButton>
              </div>
            </>
          )}
        </div>
      </div>
    </TvDrawer>
  );
}

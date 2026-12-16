"use client";
import { StatusDot, type BadgeTone } from "../../components/primitives";
import { TvDrawer } from "../../components/overlays";

export interface MobileNotificationItem {
  id: string;
  title: string;
  body?: string;
  tone?: "info" | "success" | "warning" | "danger";
  time: string;
  read?: boolean;
}

const NOTIFICATION_TONE: Record<NonNullable<MobileNotificationItem["tone"]>, BadgeTone> = {
  info: "info",
  success: "success",
  warning: "warning",
  danger: "danger",
};

/** Dedicated mobile notifications — full-width drawer list with text+colour status. */
export function MobileNotifications({
  open,
  onOpenChange,
  notifications,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notifications: ReadonlyArray<MobileNotificationItem>;
}) {
  return (
    <TvDrawer open={open} onOpenChange={onOpenChange} title="Notifications" side="right" size="full">
      <div aria-label="Notifications list" className="flex flex-col gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {notifications.length === 0 && <p className="tvy-body-s text-ink-3">No notifications.</p>}
        {notifications.map((n) => (
          <article
            key={n.id}
            className="flex items-start gap-2.5 rounded-[var(--tvy-radius-md)] border border-line-subtle bg-panel p-3"
            aria-label={n.title}
          >
            <span className="mt-1.5"><StatusDot tone={NOTIFICATION_TONE[n.tone ?? "info"]} pulse={!n.read} /></span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[13px] font-medium text-ink">{n.title}</p>
                <span className="tvy-mono-s shrink-0 text-ink-3">{n.time}</span>
              </div>
              {n.body && <p className="tvy-body-s mt-0.5 text-ink-2">{n.body}</p>}
            </div>
          </article>
        ))}
      </div>
    </TvDrawer>
  );
}

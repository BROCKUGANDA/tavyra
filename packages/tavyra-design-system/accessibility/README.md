# Accessibility

TAVYRA targets **WCAG 2.2 AA**. Components in this package carry the accessibility contract in `documentation/contracts.ts`; the conformance matrix and review checklist live in [`docs/ACCESSIBILITY.md`](../../../docs/ACCESSIBILITY.md).

Primitives here:

- `SkipLink.tsx` — the first tab stop on every page (`Skip to main content`, `.tvy-skip-link`).
- `LiveRegion.tsx` — polite screen-reader announcements for route and status changes.

Engineered contracts: token contrast audited across every theme (text ≥4.5:1 on all surfaces; non-text ≥3.0:1); 2px visible focus ring never removed; semantic landmarks and labelled tables; icon+text+colour status (never colour alone); reduced-motion and user motion setting; haptics optional; 44px touch targets on coarse pointers (`.tvy-touch-target`); non-3D alternatives for the Living Relay (static SVG projection + dataset table).

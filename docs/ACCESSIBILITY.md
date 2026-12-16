# TAVYRA Accessibility Conformance — WCAG 2.2 AA target

## Engineered contracts (implementation + automated verification)

| Area | Implementation | Evidence |
|---|---|---|
| Contrast | Every theme audited with an expanded matrix: text/status roles against all five surfaces (≥4.5:1), quiet status pairs (≥4.5:1), signals/chart series/action/focus against all surfaces (≥3.0:1), interactive border boundary (≥3.0:1). | `docs/CONTRAST_AUDIT.md`, `scripts/build-tokens.mjs`, `packages/tavyra-design-system/tests/design-system.test.ts` |
| Keyboard | Native semantics or complete radio/listbox keyboard patterns; dialogs, drawers, popovers and the command palette manage focus; skip link is the first tab stop on every page. | `packages/tavyra-design-system/components/{overlays,navigation}.tsx`, `packages/tavyra-design-system/accessibility/SkipLink.tsx`, `tests/e2e/design-system-quality.spec.ts` |
| Visible focus | 2px token-driven focus ring with 2px offset (`:focus-visible`), never removed. | `src/app/globals.css`, `packages/tavyra-design-system/components/primitives.tsx` |
| Screen readers | Semantic landmarks (`nav`, `main` labelled, `header`), live regions for route/status changes (`LiveRegion`, toasts), labelled tables (`aria-label` + captions; charts ship `sr-only` data tables), `aria-current` on navigation. | `packages/tavyra-design-system/accessibility/LiveRegion.tsx`, `components/data.tsx`, `components/navigation.tsx`, `e2e/design-system-quality.spec.ts` |
| Non-colour status | Status = icon + text + colour everywhere; badges carry text labels; Obsidian is the high-contrast command mode. | `components/{domain,primitives}.tsx`, themes |
| Reduced motion | OS `prefers-reduced-motion` + user-controlled setting; all presets accept `enabled` and collapse to 0 duration when off; 3D static frame + static SVG fallback; keyframes safety in `motion/keyframes.css`. | `packages/tavyra-design-system/motion/index.ts`, `tests/motion.test.ts`, `src/app/globals.css`, `tests/e2e/design-system-quality.spec.ts` |
| Touch targets | 44px minimum pointer target on coarse pointers via `.tvy-touch-target` (`TvButton`, `TvIconButton`), 48px mobile navigation FAB, safe-area padding on mobile sheets. | `src/app/globals.css`, `layouts/MobileNavigation.tsx`, `layouts/mobile/*` |
| 3D alternatives | The Living Relay always ships an accessible dataset table and a data-grounded static SVG projection; the scene is never essential; WebGL failure falls back automatically. | `3d/relay3d.tsx`, `portal/views/relay-view.tsx`, `e2e/design-system-quality.spec.ts` |
| Text scaling | Dynamic browser text scaling supported; micro typography never carries critical information. | typography contract (`foundations/typography/README.md`) |
| Icons | Decorative by default (`aria-hidden="true"`, `focusable="false"`); `label` prop when the icon is the only content (`role="img"` + `aria-label`); interactive glyphs paired with text/tooltips; size-dependent optical stroke. | `icons/index.tsx`, `glyphs/index.tsx`, `tests/icons-glyphs.test.tsx` |
| Haptics | Optional progressive enhancement; silent fallback when unsupported; global user setting; never required to understand a status. | `haptics/index.ts`, `tests/haptics.test.ts`, `e2e/design-system-quality.spec.ts` |
| Error states | Branded `ErrorState` with `role="alert"` / `aria-live="assertive"`, stable code, recoverability, retry, diagnostic reference and support copy; never stack traces or infrastructure details. | `patterns/errors.tsx`, `patterns/boundaries.tsx` |

## Dedicated portal routes

- `/design-system/accessibility` (design-system documentation and live demos)
- `/accessibility` (public accessibility statement)

## Automated coverage

- Unit/render: `packages/tavyra-design-system/tests/{design-system,icons-glyphs,motion,haptics,components,documentation,relay3d}.test.*`
- End-to-end: `tests/e2e/design-system-quality.spec.ts` (keyboard focus trap, Escape,
  skip link, live region, reduced motion, haptics fallback, mobile navigation +
  case workspace, hydration console cleanliness, WebGL-off fallback) and
  `tests/e2e/workflow.spec.ts` (mobile navigation drawer focus trap + Escape).

## Review checklist for new components

1. Keyboard-only walkthrough (Tab / Shift+Tab / Enter / Space / Esc / arrows).
2. Screen-reader pass (labels, roles, live-region announcements).
3. All three themes + 400% zoom + 320px viewport.
4. Reduced-motion pass — information preserved, motion optional.
5. Contrast: any new colour pair enters the token audit.
6. Non-colour status channel (icon/text) for every state the colour encodes.
7. Add a `ComponentContract` entry in `packages/tavyra-design-system/documentation/contracts.ts`.

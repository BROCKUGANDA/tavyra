# TAVYRA Accessibility Conformance — WCAG 2.2 AA target

## Engineered contracts (implementation + automated verification)

| Area | Implementation | Evidence |
|---|---|---|
| Contrast | Critical text and non-text token pairs are audited across all three themes; interactive control boundaries use a dedicated strong border verified at ≥3:1 against their fill | `docs/CONTRAST_AUDIT.md`, `scripts/build-tokens.mjs`, `tests/design-system.test.ts` |
| Keyboard | Core controls use native semantics or complete radio/listbox keyboard patterns; dialogs, drawers and popovers manage focus; skip link is the first tab stop | browser + E2E verification |
| Visible focus | 2px token-driven focus ring with offset (`:focus-visible`), never removed | `globals.css` |
| Screen readers | Semantic landmarks (`nav`, `main` labelled, `header`), live regions for status (`role=status` toasts, announcer demo), labelled tables (charts ship an `sr-only` data table), `aria-current` on navigation | `data.tsx`, `overlays.tsx`, `navigation.tsx` |
| Non-colour status | Status = icon + text + colour everywhere; badges carry text labels; Obsidian theme provides the high-contrast command mode | `domain.tsx`, themes |
| Reduced motion | OS `prefers-reduced-motion` honoured **and** a user-controlled setting; motion disabled ⇒ no rotation/flow in 3D, static fallbacks, functional transitions only | `theme.tsx`, `relay3d.tsx`, `globals.css` |
| Touch targets | Primary mobile navigation uses a 48px target; compact controls retain visible focus and surrounding layout space | `navigation.tsx`, `primitives.tsx` |
| 3D alternatives | The Living Relay always ships an accessible dataset table and static projection; the scene is never essential | `relay-view.tsx` |
| Text scaling | Dynamic browser text scaling supported; micro typography never carries critical information | typography contract |
| Icons | Decorative by default (`aria-hidden`); `label` prop when icon-only; interactive glyphs paired with text/tooltips | `icons/index.tsx` |

## Review checklist for new components

1. Keyboard-only walkthrough (Tab / Shift+Tab / Enter / Space / Esc / arrows).
2. Screen-reader pass (labels, roles, live-region announcements).
3. All three themes + 400% zoom + 320px viewport.
4. Reduced-motion pass — information preserved, motion optional.
5. Contrast: any new colour pair enters `scripts/build-tokens.mjs` audit.
6. Non-colour status channel (icon/text) for every state the colour encodes.

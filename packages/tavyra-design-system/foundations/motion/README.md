# Motion (foundations)

Tokens: `motion.duration.*` and `motion.easing.*` in `tokens/primitives.json`; runtime engine in `packages/tavyra-design-system/motion/index.ts`.

- Durations: instant 80ms · micro 120ms · short 180ms · standard 240ms · long 360ms · immersive 560ms.
- Easing curves: standard (`0.2, 0, 0, 1`) · enter (`0, 0, 0.2, 1`) · exit (`0.4, 0, 1, 1`) · emphasized (`0.2, 0.8, 0.2, 1`) · settle (`0.34, 1.3, 0.64, 1`) · data (`0.3, 0, 0.2, 1`) · camera (`0.45, 0, 0.15, 1`).
- Presets cover micro, component, navigation, data, agent and 3D patterns; every preset takes `enabled` and yields zero duration when motion is off.
- `prefers-reduced-motion: reduce` and the user setting (`data-motion="off"`) suppress animation; information is always preserved in static form.
- No flashing, no decorative infinite loops, no fake progress.

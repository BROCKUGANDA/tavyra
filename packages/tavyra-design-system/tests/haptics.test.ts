import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HAPTIC_PATTERNS, useHaptics } from "@tavyra/haptics";

function Probe() {
  const status = useHaptics();
  return createElement("span", {
    "data-supported": String(status.supported),
    "data-enabled": String(status.enabled),
  }, "probe");
}

describe("TAVYRA haptics", () => {
  it("defines the six semantic patterns with positive durations", () => {
    expect(Object.keys(HAPTIC_PATTERNS).sort()).toEqual([
      "criticalConfirmation", "error", "lightInteraction", "selection", "success", "warning",
    ]);
    for (const [name, value] of Object.entries(HAPTIC_PATTERNS)) {
      const total = Array.isArray(value) ? value.reduce((a, b) => a + b, 0) : value;
      expect(total, name).toBeGreaterThan(0);
    }
  });

  it("reports unsupported and disabled on the server snapshot without throwing", () => {
    const html = renderToStaticMarkup(createElement(Probe));
    expect(html).toContain('data-supported="false"');
    expect(html).toContain('data-enabled="false"');
  });
});

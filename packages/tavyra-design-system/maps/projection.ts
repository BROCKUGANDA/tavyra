/**
 * Equirectangular projection used by the 2D fallback of the Living Relay.
 * Pure helper so the static SVG fallback and any map surface share one contract.
 */
export function projectEquirectangular(
  lat: number,
  lon: number,
  width: number,
  height: number,
  padding = 20,
): { x: number; y: number } {
  return {
    x: ((lon + 180) / 360) * (width - 2 * padding) + padding,
    y: ((90 - lat) / 180) * (height - 2 * padding) + padding,
  };
}

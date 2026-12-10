import { beforeEach, describe, expect, it, vi } from "vitest";

const { safeFetchMock } = vi.hoisted(() => ({ safeFetchMock: vi.fn() }));

vi.mock("@/lib/integrations/http-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/integrations/http-client")>();
  return { ...actual, safeFetch: safeFetchMock };
});

import { NominatimGisConnector } from "@/lib/integrations/gis-nominatim";

describe("Nominatim request throttling", () => {
  beforeEach(() => {
    safeFetchMock.mockReset();
    safeFetchMock.mockImplementation(async () => new Response("[]", {
      headers: { "content-type": "application/json" },
    }));
  });

  it("serializes calls across connector instances to the one-request-per-second budget", async () => {
    const starts: number[] = [];
    safeFetchMock.mockImplementation(async () => {
      starts.push(Date.now());
      return new Response("[]", { headers: { "content-type": "application/json" } });
    });
    const first = new NominatimGisConnector();
    const second = new NominatimGisConnector();

    await Promise.all([
      first.fetchResource("geocode", { q: "Kampala" }),
      second.fetchResource("geocode", { q: "Entebbe" }),
    ]);

    expect(starts).toHaveLength(2);
    expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(1_000);
  });
});
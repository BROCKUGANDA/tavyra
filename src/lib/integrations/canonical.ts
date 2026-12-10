import { z } from "zod";

/**
 * TAVYRA Integration Fabric — canonical data model.
 *
 * Every external system is converted into this representation before entering
 * the core workflow. Externally sourced records always preserve provenance so
 * an external work-order ID is never confused with a TAVYRA case ID.
 */

export const provenanceSchema = z.object({
  provider: z.string().min(1).max(120),
  systemId: z.string().min(1).max(200),
  resourceType: z.string().min(1).max(120),
  resourceVersion: z.string().max(60).optional().default(""),
  importedAt: z.string().datetime(),
  sourceTimestamp: z.string().refine((v) => v === "" || !Number.isNaN(Date.parse(v)), "Invalid ISO datetime").optional().default(""),
  classification: z
    .enum(["public", "organization_private", "restricted", "secret"])
    .default("organization_private"),
  tenantId: z.string().min(1).max(120),
  mappingVersion: z.string().max(40).default("1.0.0"),
});

export type Provenance = z.infer<typeof provenanceSchema>;

const canonicalBase = z.object({
  provenance: provenanceSchema,
});

export const canonicalReportSchema = canonicalBase.extend({
  kind: z.literal("Report"),
  title: z.string().min(1).max(200),
  category: z.string().min(1).max(80),
  locationText: z.string().max(300).default(""),
  channel: z.string().min(1).max(80),
  description: z.string().max(8000).default(""),
  reportedBy: z.string().max(200).default(""),
});

export const canonicalWorkOrderSchema = canonicalBase.extend({
  kind: z.literal("WorkOrder"),
  externalStatus: z.string().min(1).max(120),
  /** Normalized TAVYRA-side status — never the raw external string. */
  tavyraStatus: z.enum([
    "DRAFT",
    "SUBMITTED",
    "ACCEPTED",
    "EXECUTED",
    "CONFIRMED",
    "RECONCILED",
    "FAILED",
  ]),
  title: z.string().min(1).max(200),
  assignee: z.string().max(200).default(""),
  dueAt: z.string().datetime().nullable().default(null),
});

export const canonicalNotificationSchema = canonicalBase.extend({
  kind: z.literal("Notification"),
  template: z.string().min(1).max(120),
  recipientRef: z.string().min(1).max(200),
  locale: z.string().max(12).default("en"),
  variables: z.record(z.string(), z.string()).default({}),
});

export const canonicalGeocodeSchema = canonicalBase.extend({
  kind: z.literal("Geocode"),
  query: z.string().min(1).max(300),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  displayName: z.string().max(500).default(""),
  jurisdictionHint: z.string().max(200).default(""),
});

export type CanonicalReport = z.infer<typeof canonicalReportSchema>;
export type CanonicalWorkOrder = z.infer<typeof canonicalWorkOrderSchema>;
export type CanonicalNotification = z.infer<typeof canonicalNotificationSchema>;
export type CanonicalGeocode = z.infer<typeof canonicalGeocodeSchema>;

export type CanonicalRecord =
  | CanonicalReport
  | CanonicalWorkOrder
  | CanonicalNotification
  | CanonicalGeocode;

/** Validate an unknown externally-sourced object into its canonical form. */
export function toCanonical(kind: string, record: unknown): CanonicalRecord {
  if (kind === "Report") return canonicalReportSchema.parse(record);
  if (kind === "WorkOrder") return canonicalWorkOrderSchema.parse(record);
  if (kind === "Notification") return canonicalNotificationSchema.parse(record);
  if (kind === "Geocode") return canonicalGeocodeSchema.parse(record);
  throw new Error(`Unknown canonical kind: ${kind}`);
}
export function provenanceFor(input: {
  provider: string;
  systemId?: string;
  resourceType: string;
  resourceVersion?: string;
  sourceTimestamp?: string;
  classification?: Provenance["classification"];
  tenantId: string;
  mappingVersion?: string;
}): Provenance {
  return provenanceSchema.parse({
    provider: input.provider,
    systemId: input.systemId ?? "default",
    resourceType: input.resourceType,
    resourceVersion: input.resourceVersion ?? "",
    importedAt: new Date().toISOString(),
    sourceTimestamp: input.sourceTimestamp ?? "",
    classification: input.classification ?? "organization_private",
    tenantId: input.tenantId,
    mappingVersion: input.mappingVersion ?? "1.0.0",
  });
}

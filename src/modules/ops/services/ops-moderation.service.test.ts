import { describe, expect, it } from "vitest";
import {
  getReasonSeverity,
  groupAndSortModerationCases,
  type RawReportRow,
} from "./ops-moderation.service";

const makeReport = (overrides: Partial<RawReportRow>): RawReportRow => ({
  id: "r1",
  target_type: "vacancy",
  target_id: "v1",
  reporter_id: "u1",
  reason: "spam",
  comment: null,
  status: "pending",
  resolution: null,
  resolution_note: null,
  resolved_by: null,
  resolved_at: null,
  created_at: "2027-01-01T10:00:00Z",
  ...overrides,
});

describe("ops-moderation.service", () => {
  it("groups multiple reports for the same target and sorts by severity then oldest", () => {
    const reports: RawReportRow[] = [
      makeReport({
        id: "r1",
        target_type: "vacancy",
        target_id: "v-spam-old",
        reason: "spam",
        created_at: "2027-01-01T08:00:00Z",
      }),
      makeReport({
        id: "r2",
        target_type: "company",
        target_id: "c-fraud-new",
        reason: "fraud",
        created_at: "2027-01-01T12:00:00Z",
      }),
      makeReport({
        id: "r3",
        target_type: "company",
        target_id: "c-fraud-new",
        reason: "illegal",
        created_at: "2027-01-01T11:00:00Z",
      }),
      makeReport({
        id: "r4",
        target_type: "profile",
        target_id: "p-fraud-old",
        reason: "fraud",
        created_at: "2027-01-01T09:00:00Z",
      }),
    ];

    const names = new Map<string, string>([
      ["vacancy:v-spam-old", "Mesero"],
      ["company:c-fraud-new", "Empresa X"],
      ["profile:p-fraud-old", "Juan Pérez"],
    ]);

    const grouped = groupAndSortModerationCases(reports, names);
    expect(grouped.map((c) => `${c.targetType}:${c.targetId}`)).toEqual([
      "company:c-fraud-new",
      "profile:p-fraud-old",
      "vacancy:v-spam-old",
    ]);

    expect(grouped[0]).toMatchObject({
      targetName: "Empresa X",
      primaryReason: "illegal",
      severity: getReasonSeverity("illegal"),
      reportCount: 2,
      oldestReportAt: "2027-01-01T11:00:00Z",
    });
  });
});

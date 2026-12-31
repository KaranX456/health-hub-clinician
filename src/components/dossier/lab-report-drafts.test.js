import { describe, expect, test } from "bun:test";
import { draftLabRows, emptyLabDraft, labReportPayload } from "./lab-report-drafts";

describe("report review", () => {
  test("copies explicit values and units without inferring missing fields", () => {
    const rows = draftLabRows("HbA1c 6.2 % 4.0-5.6\nFasting glucose 100\nGlucose mg/dL\nGlucose 70-100 mg/dL");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ test_name: "HbA1c", value: "6.2", unit: "%", reference_range: "4.0-5.6", recorded_at: "" });
    expect(rows[1].unit).toBe("");
    expect(draftLabRows("HbA1c 6.2 High")[0].unit).toBe("");
    expect(draftLabRows("unreadable")).toEqual([emptyLabDraft()]);
  });
  test("requires review and every mandatory field on every row", () => {
    const row = { ...emptyLabDraft(), test_name: "HbA1c", value: "6.2", unit: "%", recorded_at: "2026-12-31" };
    expect(() => labReportPayload("patient", [row], false)).toThrow();
    for (const field of ["test_name", "value", "unit", "recorded_at"]) {
      expect(() => labReportPayload("patient", [row, { ...row, [field]: "" }], true)).toThrow();
    }
    expect(() => labReportPayload("patient", [{ ...row, recorded_at: "2026-02-30" }], true)).toThrow();
    expect(() => labReportPayload("patient", [], true)).toThrow();
    expect(labReportPayload("patient", [row], true)[0]).toEqual({ patient_id: "patient", test_name: "HbA1c", value: "6.2", unit: "%", reference_range: null, recorded_at: "2026-12-31T00:00:00.000Z", ingestion_path: "photo_ocr", reviewed_and_corrected: true });
  });
});
